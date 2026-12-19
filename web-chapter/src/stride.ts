import {MathUtils, Quaternion, Vector3} from 'three'
const {smoothstep:s,lerp}=MathUtils
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),roll=new Quaternion()
const curve=(u:number,a:number,b:number,m:number,n:number)=>{
 const w=1-u
 return lerp(a,b,u*u*(3-2*u))+u*w*(w*m-u*n)
}

/** Re-time the forward landmarks in tools/gaits.py against the *blended*
 * stride, before contact arbitration. Distances are local metres. The shared
 * leg solver is still the sole writer of the physical leg. */
export function stridePose(t:number,side:number,speed:number,stride:number,stance:number,
                           weight:number,target:Vector3,rotation:Quaternion){
 const jog=s(speed,.95,2.38),fast=s(speed,2.3,5.55)
 const travel=stance*stride
 const reach=travel*lerp(.456,.345,jog)
 const toe=.63+.25*jog+.21*fast
 const heelHeight=.081, pivot=.16
 const lift=(pitch:number)=>pivot*Math.sin(pitch)+heelHeight*Math.cos(pitch)
 const advance=(pitch:number)=>pivot*(1-Math.cos(pitch))+heelHeight*Math.sin(pitch)
 const push=s(t/stance,.48,1)
 let pitch=toe*push, y=lift(pitch), z=reach-stride*t+advance(pitch)
 if(t>stance){
  // Continuous toe-off, fold, recovery under the pelvis, then retraction.
  // Match dZ/dphase at both ends to the pitch speed of the planted shoe.
  const u=(t-stance)/(1-stance),v=stride*(1-stance)
  const back=reach-travel+advance(toe)
  const fold=.30+.045*jog
  const peak=.178+.130*jog+.213*fast
  const apex=lerp(back+.052,-.248,jog)
  const front=reach+.052+.056*jog+.048*fast
  pitch=toe+.19*s(u,0,.19)-(toe+.19)*s(u,.19,.755)-.10*s(u,.65,.82)*(1-s(u,.84,1))
  y=u<fold?lerp(lift(toe),peak,s(u,0,fold)):
    lerp(peak,.081,s(u,fold,1))
  y=Math.max(y, lift(Math.max(0,pitch))+.012*Math.sin(u*Math.PI))
  z=u<fold?curve(u/fold,back,apex,-v*fold,v*fold*.68):
    u<.81?curve((u-fold)/(.81-fold),apex,front,v*(.81-fold)*.68,0):
    curve((u-.81)/.19,front,reach,0,-v*.19)
 }
 // Preserve the authored lateral track. No medial pull or ankle scaling.
 target.y=lerp(target.y,y,weight)
 target.z=lerp(target.z,z,weight)
 roll.setFromAxisAngle(Y,side*.052).multiply(pitchQ.setFromAxisAngle(X,pitch))
 rotation.slerp(roll,weight)
}
const pitchQ=new Quaternion()
