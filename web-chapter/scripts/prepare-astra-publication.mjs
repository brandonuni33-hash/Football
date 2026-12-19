/** Build a candidate-only registry patch. Never mutates the integration checkout or Stable. */
import {readFileSync as read, writeFileSync as write, mkdirSync, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve,dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {parseRegistry,mergePublished,selectAssets,rigContract,engineContract} from '../src/stp-engine/registry.ts'
import {decodePack} from '../src/stp-engine/playable.ts'
import {Bone} from 'three'
const [exportGLB,descriptor,publication]=process.argv.slice(2)
assert(publication,'node --import tsx scripts/prepare-astra-publication.mjs export.glb description.json dossier-publication')
const root=fileURLToPath(new URL('../',import.meta.url))
const input=JSON.parse(read(descriptor,'utf8'))
for(const key of ['id','version','actor'])assert(/^[a-z0-9][a-z0-9._-]{0,62}$/.test(input[key]??''),key)
assert(typeof input.name==='string'&&typeof input.source==='string'&&input.bindings?.length&&input.bindings.length<=9)
const pub=resolve(publication)
assert(pub!==join(root,'public')&&!pub.startsWith(join(root,'public')+'/'),'Utiliser un dossier séparé du Studio.')
const local=parseRegistry(JSON.parse(read(join(root,'public/stp-registry/candidate.json'),'utf8')),'candidate')
const actor=selectAssets(local,input.actor,'none').actor
assert(actor.native,'Le personnage ne dispose pas du rig natif.')
const glb=join(root,'public',actor.file)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const actorBytes=read(glb)
assert.equal(sha(actorBytes),actor.sha256)
const file='stp-registry/packs/'+input.id+'--'+input.version+'.json'
const target=join(pub,file),index=join(pub,'stp-registry/published.json')
const previous=existsSync(index)?JSON.parse(read(index,'utf8')):{format:1,engine:engineContract,channel:'candidate',packs:[],defaultPack:''}
if(previous.packs.length)mergePublished(local,previous)
assert(!previous.packs.some(p=>p.id===input.id||p.file===file)&&!existsSync(target),'ID déjà publié ; choisir un nouvel ID (les vieux liens restent valides).')
const bones=new Map()
for(const x of JSON.parse(actorBytes.subarray(20,20+actorBytes.readUInt32LE(12))).nodes){
 if(!x.name)continue
 const b=new Bone();b.name=x.name;bones.set(b.name.replace(/[^\p{L}\p{N}_]/gu,''),b)
}
const scratch=join(pub,'.candidate-'+process.pid+'.json')
mkdirSync(pub,{recursive:true})
try{
 execFileSync('python3',[join(root,'scripts/publish-astra-pack.py'),glb,resolve(exportGLB),scratch,...input.bindings],{stdio:'inherit'})
 const bytes=read(scratch);assert(bytes.length<=1_400_000)
 const pack={id:input.id,version:input.version,name:input.name,source:input.source,rig:rigContract,actors:[actor.id],sha256:sha(bytes),file}
 const next={...previous,packs:[...previous.packs,pack],defaultPack:pack.id}
 const selection=selectAssets(mergePublished(local,next),actor.id,pack.id)
 const clips=decodePack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),bones,selection)
 mkdirSync(dirname(target),{recursive:true})
 write(target,bytes,{flag:'wx'})
 write(index,JSON.stringify(next,null,2)+'\n')
 console.log(JSON.stringify({candidate:pack.id,sha256:pack.sha256,clips:clips.map(x=>({name:x.name,tracks:x.tracks.length})),file,manifest:'stp-registry/published.json'}))
}finally{const {rmSync}=await import('node:fs');rmSync(scratch,{force:true})}
