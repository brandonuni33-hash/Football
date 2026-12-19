/** Shared by the Astra workspace and lab. Loading a track never promotes it. */
export const engineContract='stp-engine/1'
export const rigContract='stp-humanoid/yup-zforward/1'
export type Channel='stable'|'candidate'|'experimental'
export type Asset={id:string;name:string;version:string;rig:string;file:string;sha256:string;source:string;native:boolean}
export type Pack={published?:true;id:string;name:string;version:string;rig:string;file:string;sha256:string;source:string;actors:string[]}
export type Registry={format:1;engine:string;channel:Channel;actors:Asset[];packs:Pack[];defaultActor:string;defaultPack:string}
export type Selection={actor:Asset;pack:Pack|null;channel:Channel}
const token=(v:unknown)=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,62}$/.test(v)
const hex=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)
const plain=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=160
export const registryPath=(c:Channel)=>'/stp-registry/'+c+'.json'
export function parseRegistry(raw:unknown,channel:Channel):Registry {
 const m=raw as Registry
 if(!m||m.format!==1||m.engine!==engineContract||m.channel!==channel||!Array.isArray(m.actors)||!Array.isArray(m.packs)||m.actors.length>20||m.packs.length>36)throw Error('Canal ou contrat incompatible')
 const unique=(v:{id:string}[])=>new Set(v.map(a=>a.id)).size===v.length
 for(const a of m.actors)if(!a||!token(a.id)||!token(a.version)||!plain(a.name)||a.rig!==rigContract||
  typeof a.file!=='string'||!/^actors\/[a-z0-9][a-z0-9._-]+\.glb$/.test(a.file)||!hex(a.sha256)||!plain(a.source)||typeof a.native!=='boolean')throw Error('Personnage incompatible')
 for(const p of m.packs)if(!p||!token(p.id)||!token(p.version)||!plain(p.name)||p.rig!==rigContract||
  typeof p.file!=='string'||!/^stp-registry\/packs\/[a-z0-9][a-z0-9._-]+\.json$/.test(p.file)||!hex(p.sha256)||!plain(p.source)||
  !Array.isArray(p.actors)||!p.actors.length||p.actors.some(id=>!m.actors.some(a=>a.id===id&&a.native)))throw Error('Pack ou rig incompatible')
 if(!unique(m.actors)||!unique(m.packs)||!m.actors.some(a=>a.id===m.defaultActor)||!m.packs.some(p=>p.id===m.defaultPack&&p.actors.includes(m.defaultActor)))throw Error('Identifiant ou version par défaut invalide')
 return m
}
// Public preview-only distribution. Stable and actor GLBs never use this origin.
export const candidateOrigin='https://raw.githubusercontent.com/brandonuni33-hash/Football/refs/heads/stp-assets-candidate/web-chapter/public/'
export function mergePublished(local:Registry,raw:unknown):Registry {
 const m=raw as {format:number;engine:string;channel:string;packs:Pack[];defaultPack:string}
 if(local.channel!=='candidate'||m?.format!==1||m.engine!==engineContract||m.channel!=='candidate'||!Array.isArray(m.packs)||!m.packs.length||m.packs.length>12)throw Error('Publication candidate incompatible')
 const packs=m.packs.map(p=>{
  if(!p||!token(p.id)||!token(p.version)||p.file!=='stp-registry/packs/'+p.id+'--'+p.version+'.json'||local.packs.some(x=>x.id===p.id||x.file===p.file))throw Error('Publication non immuable')
  return {...p,published:true as const}
 })
 if(!packs.some(p=>p.id===m.defaultPack))throw Error('Candidat publié manquant')
 return parseRegistry({...local,packs:[...local.packs,...packs],defaultPack:m.defaultPack},'candidate')
}
async function bounded(r:Response,max:number){
 if(!r.ok||!r.body||Number(r.headers.get('content-length'))>max)throw Error('Publication indisponible ou trop lourde')
 const body=r.body.getReader(),out=new Uint8Array(max);let n=0
 try{
  for(;;){
   const {done,value}=await body.read();if(done)break
   if(n+value.byteLength>max)throw Error('Publication trop lourde')
   out.set(value,n);n+=value.byteLength
  }
  return out.buffer.slice(0,n)
 }finally{await body.cancel().catch(()=>{})}
}
export async function readRegistry(channel:Channel,localOnly=false):Promise<Registry>{
 const r=await fetch(registryPath(channel),{cache:'no-cache',credentials:'same-origin',redirect:'error'})
 if(!r.ok)throw Error('Catalogue indisponible')
 const raw=await r.json()
 const local=parseRegistry(raw,channel)
 // The same-origin registry cannot redirect files to an external host.
 for(const p of local.packs)delete p.published
 if(localOnly||channel!=='candidate')return local
 try{
  const response=await fetch(candidateOrigin+'stp-registry/published.json',{cache:'no-cache',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(2200)})
  return mergePublished(local,JSON.parse(new TextDecoder().decode(await bounded(response,32_768))))
 }catch{return local}
}
export function selectAssets(reg:Registry,actorId?:string|null,packId?:string|null):Selection {
 const actor=reg.actors.find(a=>a.id===(actorId||reg.defaultActor))
 if(!actor)throw Error('Personnage absent du canal')
 const packs=reg.packs.filter(p=>p.rig===actor.rig&&p.actors.includes(actor.id))
 const pack=packId==='none'?null:packId?packs.find(p=>p.id===packId):
  packs.find(p=>p.id===reg.defaultPack)??packs[0]??null
 if(packId&&packId!=='none'&&!pack)throw Error('Animation incompatible avec le personnage sélectionné')
 return {actor,pack:pack??null,channel:reg.channel}
}
export async function readVerified(file:string,sha256:string,max:number,published=false){
 if(published&&!/^stp-registry\/packs\/[a-z0-9][a-z0-9._-]+--[a-z0-9][a-z0-9._-]+\.json$/.test(file))throw Error('Chemin publié invalide')
 const r=await fetch((published?candidateOrigin:'/')+file,{cache:'force-cache',credentials:published?'omit':'same-origin',redirect:'error',signal:published?AbortSignal.timeout(5000):undefined})
 if(!r.ok)throw Error('Fichier indisponible')
 const declared=Number(r.headers.get('content-length'));if(declared>max)throw Error('Fichier trop lourd')
 const bytes=published?await bounded(r,max):await r.arrayBuffer()
 if(bytes.byteLength>max||bytes.byteLength<20)throw Error('Taille de fichier incompatible')
 const got=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
 if(got!==sha256)throw Error('Version corrompue ou non publiée')
 return bytes
}
