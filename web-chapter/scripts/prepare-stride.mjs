import {readFileSync as read, writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir='public/stp-registry/'
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=read(dir+'packs/course-locomotion-06--06.1.json')
assert.equal(hash(raw),'42feca0a3d99a8298f559a533c3db1b25d482e0488ee3a01f4f73bb57b13f2d9')
const data=JSON.parse(raw)
const clip=data.clips[0]
assert.equal(clip.name,'STP • Course libre')
assert.equal(clip.tracks.length,18)
// Blender's frame 1 was interpreted as a pause at every loop boundary.
// Preserve all authored poses and map the actual first and last sample to 0..1.
for(const track of clip.tracks){
 const t0=track.times[0], span=track.times.at(-1)-t0
 track.times=track.times.map(t=>+((t-t0)*clip.duration/span).toFixed(7))
}
const file='stp-registry/packs/course-appuis--06.2.json', bytes=JSON.stringify(data)+'\n'
const reg=JSON.parse(read(dir+'candidate.json'))
const meta={id:'course-appuis',version:'06.2',name:'Course et appuis · 06.2',file,rig:data.rig,actors:['yanis-studio-05'],sha256:hash(bytes),source:'Astra LOC Course 06.1 @fd8fdca · cycle recalé dès la première pose'}
const prior=reg.packs.find(p=>p.id===meta.id)
if(prior)assert.deepEqual(prior,meta)
else reg.packs.push(meta)
write('public/'+file,bytes)
write(dir+'candidate.json',JSON.stringify(reg,null,2)+'\n')
console.log(meta.sha256)
