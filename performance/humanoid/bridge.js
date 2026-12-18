import {Quaternion} from 'three'
import {bindMaster} from '../retarget.js'
// Optional adapter for a Dot motion source. Bind once in neutral pose.
// Input character owns gameplay, contact requests, facing and phase.
export function bindHumanoid(actor,scene){
 const chains=['L','R'].map(side=>{
  const get=n=>scene.getObjectByName(n+side)
  const shin=get('Shin'),hand=get('Hand'),knee=get('Knee'),twist=get('Twist')
  if(![shin,hand,knee,twist,get('Toe')].every(Boolean))throw Error('STP Humanoid V1 required')
  const correctives=[['Hip','Thigh',.6],['Deltoid','UpperArm',.48],['Ankle','Foot',.5]].map(([out,src,w])=>{
   const a=get(src),b=get(out)
   return {a,b,w,inv:a.quaternion.clone().invert(),rest:b.quaternion.clone()}
  })
  return {correctives,shin,hand,knee,twist,shinInv:shin.quaternion.clone().invert(),
   handInv:hand.quaternion.clone().invert(),k0:knee.quaternion.clone(),t0:twist.quaternion.clone()}
 })
 const spine=[['Lumbar','Spine'],['Thoracic','Chest']].map(([n,src])=>{
  const a=scene.getObjectByName(src),b=scene.getObjectByName(n)
  return {a,b,inv:a.quaternion.clone().invert(),rest:b.quaternion.clone()}
 })
 const base=bindMaster(actor,scene)
 const q=new Quaternion(),tmp=new Quaternion()
 return {...base,update(){
  base.update()
  for(const {a,b,inv,rest} of spine){
   q.multiplyQuaternions(inv,a.quaternion)
   b.quaternion.copy(rest).multiply(tmp.identity().slerp(q,.5))
  }
  for(const c of chains){
   for(const {a,b,w,inv,rest} of c.correctives){
    q.multiplyQuaternions(inv,a.quaternion)
    b.quaternion.copy(rest).multiply(tmp.identity().slerp(q,w))
   }
   q.multiplyQuaternions(c.shinInv,c.shin.quaternion)
   c.knee.quaternion.copy(c.k0).multiply(tmp.identity().slerp(q,.5))
   q.multiplyQuaternions(c.handInv,c.hand.quaternion)
   q.set(0,q.y,0,q.w).normalize()
   c.twist.quaternion.copy(c.t0).multiply(tmp.identity().slerp(q,.55))
  }
 }}
}
