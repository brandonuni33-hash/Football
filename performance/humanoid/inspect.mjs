import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import * as T from 'three'
globalThis.self=globalThis
const g=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync('humanoid/out/Yanis-Runtime.glb')).buffer,'')
import {fit,standard,small,tall} from './fit.js'
import assert from 'node:assert/strict'
assert.equal(g.animations.length,19)
for(const cfg of [standard,small,tall]){
 const rig=fit(g,cfg)
 assert.equal(rig.joints.length,45)
 assert.equal(rig.soles.length,2)
 const h=rig.model.getObjectByName('Hips')
 const foot=rig.model.getObjectByName('FootL')
 const knee=rig.model.getObjectByName('ShinL')
 const vec=o=>o.getWorldPosition(new T.Vector3())
 for(const c of rig.clips){
  let low=1,max=0,slide=0,ref,depth=0
  for(let i=0;i<=Math.round(c.duration*60);i++){
   const {raw,heights,lift}=rig.sample(c.name,i/60)
   assert(Math.min(...heights)>=-1e-6)
   for(const pads of rig.contacts){assert.equal(pads.length,7);for(const pad of pads)assert(pad.point(new T.Vector3()).toArray().every(Number.isFinite))}
   low=Math.min(raw,low);max=Math.max(max,lift)
   if(c.name==='Flexion'){
    const p=vec(foot);ref??=p
    slide=Math.max(slide,Math.hypot(p.x-ref.x,p.z-ref.z))
    depth=Math.max(depth,vec(knee).z-p.z)
   }
  }
  assert(max<0.005 && slide<0.001)
  if(c.name==="Flexion")assert(depth>.15)
  console.log(cfg.height,c.name,...[low,max,slide,depth].map(x=>(1000*x).toFixed(2)))
 }
}
import {bindHumanoid} from './bridge.js'
const source=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync('game/public/actors/joueurs.glb')).buffer,'')
const actor={root:new T.Group()}
actor.root.add(source.scene)
const binding=bindHumanoid(actor,g.scene)
const mixer=new T.AnimationMixer(source.scene)
let steps=0
for(const c of source.animations.slice(0,3)){
 mixer.stopAllAction()
 mixer.clipAction(c).play()
 for(let j=0;j<30;j++){
  mixer.setTime(j*c.duration/30)
  binding.update()
  actor.root.updateMatrixWorld(true)
  g.scene.traverse(b=>{if(b.isBone)assert(b.matrixWorld.elements.every(Number.isFinite))})
  steps++
 }
}
assert.equal(steps,90)
console.log('Dot',steps,source.animations.slice(0,3).map(c=>c.name).join(' '))
// Confirm that the corrective bones actually move in the exported clips.
const test=fit(g,standard)
const axes=["Lumbar","Thoracic",'Spine','Chest','Head','Neck','ShoulderL','DeltoidL','HipL','AnkleL','KneeL','ToeL','FootR']
const rest=axes.map(n=>test.model.getObjectByName(n).quaternion.clone())
const peak=axes.map(()=>0)
for(const name of ['Dissociation','Flexion','Equilibre','Deroule','Micro']){
 const anchor={}
 let slip=0
 for(let f=0;f<=90;f++){
  const t=f/60
  const {heights}=test.sample(name,t)
  axes.forEach((n,i)=>{const a=test.model.getObjectByName(n).quaternion.angleTo(rest[i]);peak[i]=Math.max(peak[i],a)})
  if(name==='Deroule')continue
  for(const [j,n] of ['FootR','FootL'].entries()){
   const p=test.model.getObjectByName(n).getWorldPosition(new T.Vector3())
   if(heights[j]>.005){delete anchor[n];continue}
   anchor[n]??=p
   slip=Math.max(slip,Math.hypot(p.x-anchor[n].x,p.z-anchor[n].z))
  }
 }
 if(name!=='Deroule')console.log('support_mm',name,(1000*slip).toFixed(2))
}
axes.forEach((n,i)=>{console.log('local_deg',n,(peak[i]*180/Math.PI).toFixed(2));assert(peak[i]>.01)})
import {paint} from './weights.js'
const original=test.meshes.map(m=>m.material)
for(const name of ['Knee','Hip','Ankle','Lumbar','Thoracic','Forearm','Deltoid','Thigh']){
 paint(test,name)
 let max=0
 for(const m of test.meshes){
  const c=m.geometry.attributes.color
  for(let i=0;i<c.count;i++)max=Math.max(max,c.getY(i))
 }
 assert(max>.1,name)
}
paint(test,'')
test.meshes.forEach((m,i)=>assert.equal(m.material,original[i]))
