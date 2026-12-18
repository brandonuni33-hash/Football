import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {parseRegistry,selectAssets,engineContract,rigContract} from '../src/stp-engine/registry.ts'
import assert from 'node:assert/strict'
const load=c=>parseRegistry(JSON.parse(read('public/stp-registry/'+c+'.json','utf8')),c)
const stable=load('stable'),candidate=load('candidate')
const used=new Map()
for(const r of [stable,candidate])for(const entry of [...r.actors,...r.packs]){
 const path='public/'+entry.file
 const got=createHash('sha256').update(read(path)).digest('hex')
 assert.equal(got,entry.sha256,entry.file)
 const key=entry.id+'@'+entry.version
 if(used.has(key))assert.equal(used.get(key),entry.sha256,'Réédition d’un identifiant immuable')
 used.set(key,entry.sha256)
 if(!('actors'in entry))continue
 const pack=JSON.parse(read(path,'utf8'))
 assert.equal(pack.engine,engineContract);assert.equal(pack.rig,rigContract)
 assert(pack.clips.length>0&&pack.clips.length<=9)
 for(const id of entry.actors){
  assert.equal(pack.actorSha,selectAssets(r,id,entry.id).actor.sha256)
 }
}
assert.throws(()=>parseRegistry(candidate,'stable'))
assert.throws(()=>selectAssets(stable,stable.defaultActor,'trot-06'))
assert.notEqual(selectAssets(candidate).pack.sha256,selectAssets(stable).pack.sha256)
console.log(JSON.stringify({valid:true,immutable:used.size,stable:stable.defaultPack,candidate:candidate.defaultPack}))
