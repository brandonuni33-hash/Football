import {masteryBlend,type GroundPoint,type MasteryState} from './ball-mastery'
type Context={pace:GroundPoint;side:-1|1;arc:number;turning:boolean}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b))
export function strideRelease(a:MasteryState,c:Context){
 const {x:ux,z:uz}=a.intent, dx=a.ball.x-a.p.x,dz=a.ball.z-a.p.z
 const forward=dx*ux+dz*uz,lateral=dx*uz-dz*ux
 const alignment=Math.sin(a.yaw)*ux+Math.cos(a.yaw)*uz
 const strength=masteryBlend(a.input,a.bodyPace)
 const speed=Math.hypot(c.pace.x,c.pace.z)
 if(c.turning||Math.abs(c.arc)>.55||alignment<.83||forward<.14||speed<.18||strength<.02)return {...c.pace,extended:false,horizon:0,target:0}
 // Short horizon to the available foot. Root keeps moving; do not infer
 // travel from the outgoing ball velocity alone. Cap at 1 stride, not a lane.
 const horizon=clamp(.24-a.bodyPace*.043+(a.support===c.side?.036:0),.17,.275)
 const boot=a.feet[c.side===1?1:0]
 const footOffset=boot?clamp((boot.x-a.p.x)*ux+(boot.z-a.p.z)*uz,-.12,.15):0
 const roll=.48*horizon*horizon
 const target=.484+.073*clamp(a.bodyPace,0,1.20)+.13*footOffset
 const body=(a.bodyVelocity.x*ux+a.bodyVelocity.z*uz)
 const base=c.pace.x*ux+c.pace.z*uz
 const estimated=forward+(base-body)*horizon-roll
 // Never accelerate a ball that's already far enough; use the negative
 // branch naturally when its incoming momentum already exceeds the target.
 const toward=clamp((target-estimated)/horizon,-.21,.27)*strength
 const sideTarget=c.side*.155
 const lateralVelocity=c.pace.x*uz-c.pace.z*ux
 const side=clamp((sideTarget-lateral-lateralVelocity*horizon)*1.32,-.105,.105)*strength
 return {x:c.pace.x+ux*toward+uz*side,z:c.pace.z+uz*toward-ux*side,
  extended:Math.abs(toward)+Math.abs(side)>.012,horizon,target}
}
