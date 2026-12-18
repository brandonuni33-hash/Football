/** Low-speed experiment. Neither the envelope nor its score writes ball state. */
export type MasteryMode='reference'|'directe'|'options'
export type GroundPoint={x:number;z:number}
export type MasteryState={p:GroundPoint;ball:GroundPoint;bodyVelocity:GroundPoint;intent:GroundPoint;input:number;
 yaw:number;support:-1|0|1;feet:readonly GroundPoint[];bodyPace:number}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const unit=(x:number,z:number)=>{const r=Math.hypot(x,z)||1;return {x:x/r,z:z/r}}
const cos45=Math.SQRT1_2
const turns=[[1,0],[cos45,-cos45],[cos45,cos45],[0,-1],[0,1]] as const
const angles=[[1,0],[.994,-.109],[.994,.109]] as const
const lengths=[.76,.90,1,1.10] as const
const rotate=(x:number,z:number,c:number,s:number)=>({x:x*c-z*s,z:x*s+z*c})
export function masteryBlend(raw:number,speed:number){
 const t=clamp((raw-.30)/.24,0,1),v=clamp((speed-1.10)/.55,0,1)
 return (1-t*t*(3-2*t))*(1-v*v*(3-2*v))
}
export function reachEnvelope(a:MasteryState){
 const speed=a.bodyPace
 const x=Math.sin(a.yaw),z=Math.cos(a.yaw)
 const loaded=a.support!==0
 const free=loaded?a.feet[a.support===1?1:0]:undefined
 const freeBias=free?clamp((free.x-a.p.x)*z-(free.z-a.p.z)*x,-.21,.21)*.35:0
 return {x,z,side:freeBias,forward:.25+.09*clamp(speed,0,1.7),ahead:.155+.135*clamp(speed,0,1.7),
  across:.215+(!loaded?.03:0)+.036*clamp(speed,0,1.7),hold:loaded?.095:.055}
}
type ReachEnvelope=ReturnType<typeof reachEnvelope>
/** Previews first reachable follow-up points under five new inputs. This is
 * a ranked 2D estimate, not a touchdown prediction or a guaranteed dribble. */
function futureOptions(a:MasteryState,e:ReachEnvelope,goal:GroundPoint,direction:GroundPoint){
 const speed=Math.hypot(goal.x,goal.z)
 let best=0,count=0,score=0,mask=0
 const bodySpeed=clamp(a.bodyPace+.12,.26,1.65)
 for(let i=0;i<turns.length;i++){
  const [c,s]=turns[i],next=rotate(direction.x,direction.z,c,s)
  let useful=0
  for(const t of [.135+e.hold*.44,.235+e.hold*.45]){
   const roll=Math.max(0,1-.28*t/Math.max(.26,speed))
   const bodyTurn=clamp((t-e.hold)*6.5,0,.92)
   const rootX=a.p.x+mix(a.bodyVelocity.x,next.x*bodySpeed,bodyTurn)*t
   const rootZ=a.p.z+mix(a.bodyVelocity.z,next.z*bodySpeed,bodyTurn)*t
   const dx=a.ball.x+goal.x*t*roll-rootX, dz=a.ball.z+goal.z*t*roll-rootZ
   const frame=unit(mix(e.x,next.x,bodyTurn*.64),mix(e.z,next.z,bodyTurn*.64))
   const forward=dx*frame.x+dz*frame.z,side=dx*frame.z-dz*frame.x
   const d=((forward-e.forward)/e.ahead)**2+((side-e.side)/e.across)**2
   useful=Math.max(useful,clamp(1.34-d*.59,0,1))
  }
  if(useful>.54){mask|=1<<i;count++}
  best=Math.max(best,useful);score+=useful*(i===0?1.12:i<3?1:.76)
 }
 return {count,mask,quality:score/4.64,best}
}
export function masteryTouch(mode:MasteryMode,a:MasteryState,wanted:GroundPoint,first:boolean){
 const e=reachEnvelope(a),b=masteryBlend(a.input,a.bodyPace)
 const desired=unit(a.intent.x,a.intent.z)
 const original=unit(wanted.x,wanted.z),pace=Math.hypot(wanted.x,wanted.z)
 if(mode==='reference'||b<.001||pace<.10) {
  return {...wanted,...futureOptions(a,e,wanted,desired),weight:0,tune:'reference' as const}
 }
 // React to a deliberate cut without ever pulling the ball back at idle.
 const agreement=desired.x*original.x+desired.z*original.z
 const off=Math.abs(desired.x*e.z-desired.z*e.x)
 const aim=unit(mix(original.x,desired.x,(.74+.12*off)*b),mix(original.z,desired.z,(.74+.12*off)*b))
 const capped=clamp(a.bodyPace+.30+.13*agreement-.13*off,first?.61:.43,1.35)
 const base=mix(pace,clamp(pace,capped*.86,capped*1.12),mode==='options'?.79*b:b)
 const plain={x:aim.x*base,z:aim.z*base}
 if(mode==='directe')return {...plain,...futureOptions(a,e,plain,desired),weight:b,tune:mode}
 // Rank a small, bounded set. No candidate can redirect by more than
 // ~6° from the joystick-aligned release, and angle/pace deviations are costly.
 let best={...plain,...futureOptions(a,e,plain,desired),weight:b,tune:mode},value=best.quality
 for(const [c,s] of angles){
  const next=rotate(aim.x,aim.z,c,s*b)
  for(const k of lengths){
   const speed=clamp(base*mix(1,k,b),first?.55:.35,1.55)
   const touch={x:next.x*speed,z:next.z*speed}
   const r=futureOptions(a,e,touch,desired)
   const score=r.quality- Math.abs(k-1)*.32-Math.abs(s)*.42
   if(score>value+.013){best={...touch,...r,weight:b,tune:mode};value=score}
  }
 }
 return best
}
/** Soft brake only when the root would run beyond its reachable pocket.
 * Removes a little of the inward component, never creates a new heading. */
export function masteryApproach(a:MasteryState,moving:GroundPoint,vBall:GroundPoint){
 const e=reachEnvelope(a)
 const dx=a.ball.x-a.p.x,dz=a.ball.z-a.p.z,dist=Math.hypot(dx,dz)
 const m=masteryBlend(a.input,a.bodyPace),proj=moving.x*a.intent.x+moving.z*a.intent.z
 if(m<=0||dist>.52||dist<.095||proj<.035)return moving
 const ahead=dx*a.intent.x+dz*a.intent.z
 if(ahead<.09)return moving
 const intercept=ahead+(vBall.x*a.intent.x+vBall.z*a.intent.z-proj)*.125
 const weight=clamp((.14+e.hold*.22-intercept)/.12,0,1)*m
 if(weight<.02)return moving
 const slow=proj*weight*.20
 return {x:moving.x-slow*a.intent.x,z:moving.z-slow*a.intent.z}
}
