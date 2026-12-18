/** Git-backed advisory leases. Atomic compare-and-swap on mission + scopes. */
import {execFileSync} from 'node:child_process'
import {readFileSync as read} from 'node:fs'
import {resolve} from 'node:path'
const [op,id,owner,arg,extra]=process.argv.slice(2)
const idok=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,60}$/.test(s)
const hashok=s=>typeof s==='string'&&/^[a-f0-9]{40,64}$/.test(s)
const assert=(x,m)=>{if(!x)throw Error(m)}
const remote=process.env.STP_REMOTE??'origin'
assert(idok(remote),'Choisir un nom de remote Git, par exemple origin.')
const git=(args,stdin)=>execFileSync('git',args,{input:stdin,encoding:'utf8',stdio:['pipe','pipe','pipe'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim()
const registry='web-chapter/public/production/missions.json'
const source='refs/heads/feature/stp-unified-engine-studio-v1'
function loadRegistry(){
 const sha=git(['ls-remote','--heads',remote,source]).split(/\s+/)[0]
 assert(hashok(sha),'Registre distant indisponible : aucune réservation modifiée.')
 try{return JSON.parse(git(['show',sha+':'+registry]))}catch{
  git(['fetch','--no-tags',remote,source])
  return JSON.parse(git(['show',sha+':'+registry]))
 }
}
const data=loadRegistry()
assert(data.schema===1&&Array.isArray(data.missions),'Registre de production incompatible.')
const mission=data.missions.find(m=>m.id===id)
assert(mission&&idok(id)&&Array.isArray(mission.scopes)&&mission.scopes.length&&mission.scopes.every(idok),'Mission ou périmètre inconnu.')
const checkpointRef='refs/heads/stp-checkpoints/'+id
const taskref='refs/heads/stp-reservations/mission-'+id
const refs=[taskref,...new Set(mission.scopes.map(s=>'refs/heads/stp-reservations/scope-'+s))]
function snapshot(){
 const output=git(['ls-remote','--refs',remote,...refs,checkpointRef])
 return new Map(output?output.split('\n').map(line=>{const [sha,ref]=line.split(/\s+/);return [ref,sha]}):[])
}
const expiryGraceMs=60_000
function decode(ref,sha){
 if(!sha)return null
 assert(hashok(sha),'SHA de réservation invalide.')
 let content
 try{content=git(['show',sha+':lease.json'])}catch{
  git(['fetch','--no-tags',remote,ref])
  // If the ref advanced during fetch, do not interpret a different owner.
  content=git(['show',sha+':lease.json'])
 }
 const x=JSON.parse(content)
 assert(x.schema===1&&idok(x.mission)&&idok(x.owner)&&Number.isFinite(x.expiresAt),'Réservation corrompue, intervention manuelle requise.')
 return x
}
const shared=(current,entry,next,keepCheckpoint=false)=>{
 const targets=keepCheckpoint?[...refs,checkpointRef]:refs
 const leases=targets.map(ref=>'--force-with-lease='+ref+':'+(current.get(ref)??''))
 if(!entry)git(['push','--atomic',...leases,remote,...refs.map(ref=>':'+ref)])
 else{
  const blob=git(['hash-object','-w','--stdin'],JSON.stringify(entry,null,2)+'\n')
  const tree=git(['mktree'],'100644 blob '+blob+'\tlease.json\n')
  const sha=git(['commit-tree',tree,...(next?['-p',next]:[]),'-m','STP reservation '+id])
  git(['push','--atomic',...leases,remote,...targets.map(ref=>sha+':'+ref)])
  return sha
 }
}
function verifyOwned(current){
 assert(hashok(arg)&&current.get(taskref)===arg&&refs.every(ref=>current.get(ref)===arg),'Ancien jeton : relire status ; aucune réservation modifiée.')
 const entry=decode(taskref,arg)
 assert(entry.mission===id&&entry.owner===owner,'Seul le titulaire courant peut mettre à jour ce jeton.')
 assert(entry.expiresAt>Date.now(),'Réservation expirée : reprendre par claim.')
 return entry
}
try{
 const current=snapshot(),now=Date.now()
 if(op==='status'){
  const rows=refs.map(r=>{const sha=current.get(r);const lease=decode(r,sha);return {ref:r,sha,active:!!lease&&lease.expiresAt+expiryGraceMs>now,lease}})
  const archived=decode(checkpointRef,current.get(checkpointRef))?.checkpoint??null
  console.log(JSON.stringify({mission,locks:rows,archived},null,2))
 }else{
  assert(idok(owner),'Identifiant du travailleur requis (ex. astra, dot, landers).')
  if(op==='claim'){
   const hours=Number(arg??2);assert(hours>=.25&&hours<=8,'Durée autorisée : 0,25 à 8 h.')
   for(const r of refs){
    const c=decode(r,current.get(r))
    assert(!c||c.expiresAt+expiryGraceMs<=now,'Périmètre réservé : '+r+' pour '+c?.mission+' ('+c?.owner+').')
   }
   const before=decode(taskref,current.get(taskref))??decode(checkpointRef,current.get(checkpointRef))
   const entry={schema:1,mission:id,owner,createdAt:now,expiresAt:now+hours*3600000,scopes:mission.scopes,checkpoint:before?.checkpoint??null}
   console.log(JSON.stringify({token:shared(current,entry,current.get(taskref)),...entry}))
  }else if(op==='check'){
   const entry=verifyOwned(current);console.log(JSON.stringify({ok:true,expiresAt:entry.expiresAt}))
  }else if(op==='release'){
   verifyOwned(current);shared(current,null);console.log(JSON.stringify({released:true,mission:id}))
  }else if(op==='checkpoint'||op==='renew'){
   const prev=verifyOwned(current)
   if(op==='checkpoint'){
    assert(extra,'Indiquer le fichier de point de reprise.')
    const x=JSON.parse(read(resolve(extra),'utf8'))
    assert(typeof x.branch==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9/._-]{0,170}$/.test(x.branch)&&!x.branch.includes('..')&&hashok(x.commit),'Branche et commit checkpoint requis.')
    const actual=git(['ls-remote','--heads',remote,'refs/heads/'+x.branch]).split(/\s+/)[0]
    assert(actual===x.commit,'Le point de reprise doit correspondre au commit déjà poussé sur la branche.')
    for(const k of ['files','decisions','tests','blockers','next'])assert(Array.isArray(x[k])&&x[k].length<=30&&x[k].every(v=>typeof v==='string'&&v.length<=700),k+' doit être une liste courte.')
    assert(x.files.length&&x.next.length,'Indiquer les fichiers et au moins la prochaine étape.')
    prev.checkpoint={...x,recordedAt:now}
    assert(JSON.stringify(prev.checkpoint).length<16000,'Point de reprise trop gros.')
   }else{
    const h=Number(extra??2);assert(h>=.25&&h<=8,'Durée autorisée : 0,25 à 8 h.');prev.expiresAt=now+h*3600000
   }
   console.log(JSON.stringify({token:shared(current,prev,arg,op==='checkpoint'),...prev}))
  }else throw Error('Commandes : status, claim, check, checkpoint, renew, release.')
 }
}catch(e){
 const detail=typeof e.stderr==='string'?e.stderr.trim():''
 console.error((detail||e.message).slice(0,2000));process.exitCode=1
}
