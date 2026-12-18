import {Quaternion} from 'three'
import {bindMaster} from '../retarget.js'
// Optional adapter for a Dot motion source. Bind once in neutral pose.
// Input character owns gameplay, contact requests, facing and phase.
export function bindHumanoid(actor,scene){
 const chains=['L','R'].map(side=>{
  const get=n=>scene.getObjectByName(n+side)
  const shin=get('Shin'),hand=get('Hand'),knee=get('Knee'),twist=get('Twist')
  if(![shin,hand,knee,twist,get('Toe')].every(Boolean))throw Error('STP Humanoid V1 required')
  return {shin,hand,knee,twist,shinInv:shin.quaternion.clone().invert(),
   handInv:hand.quaternion.clone().invert(),k0:knee.quaternion.clone(),t0:twist.quaternion.clone()}
 })
 const base=bindMaster(actor,scene)
 const q=new Quaternion(),tmp=new Quaternion()
 return {...base,update(){
  base.update()
  for(const c of chains){
   q.multiplyQuaternions(c.shinInv,c.shin.quaternion)
   c.knee.quaternion.copy(c.k0).multiply(tmp.identity().slerp(q,.5))
   q.multiplyQuaternions(c.handInv,c.hand.quaternion)
   q.set(0,q.y,0,q.w).normalize()
   c.twist.quaternion.copy(c.t0).multiply(tmp.identity().slerp(q,.55))
  }
 }}
}
