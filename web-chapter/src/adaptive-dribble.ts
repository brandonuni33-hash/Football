import {feintDefaults} from './shoulder-feint'
import {verticalDefaults} from './vertical-appuis'
import {bodyBallDefaults} from './body-ball-dissociation'
import type {Side,Surface} from './contact-target'

export const adaptiveDefaults={
 dead:.10,micro:.30,close:.60,dynamic:.85,cadence:1,fineSteps:4,strideMin:.30,strideMax:1.55,
 distance:1,power:1,pelvis:1,torso:1,inertia:1,accel:1,decel:1,finesse:1,sensitivity:1,
 rolling:1,restitution:.48,friction:.05,...bodyBallDefaults,...verticalDefaults,...feintDefaults,
}
export type DribbleSettings=typeof adaptiveDefaults
export type DribbleInput={x:number;z:number;sprint?:boolean;sprintEffort?:number;movePace?:number;fine?:boolean;brake?:boolean}
export type CareerTouch={controle?:number;dribble?:number;vitesse?:number}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const unit=(v:number|undefined,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v/100):fallback
/** Existing career keys only. Additional per-foot ability is an integration
 * input, not a new saved RPG stat. Undefined means the default lab player. */
export function dribbleCapability(attributes?:CareerTouch,otherFoot?:number){
 const close=unit(attributes?.controle,.64),dribble=unit(attributes?.dribble,.64)
 const pace=unit(attributes?.vitesse,.64)
 return {precision:close,dexterity:dribble,pace,weakFoot:unit(otherFoot,.67)}
}
export type DribbleCapability=ReturnType<typeof dribbleCapability>
export const labCapability=dribbleCapability()
const angle=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export class AdaptiveIntent {
 private lastAngle=0
 private hadIntent=false
 private lastMagnitude=0
 private fineBlend=0
 private lastFine=false
 private releaseTime=0
 private entryTime=0
 private twistRate=0
 reset(){this.lastAngle=this.lastMagnitude=this.fineBlend=this.releaseTime=this.entryTime=this.twistRate=0;this.hadIntent=this.lastFine=false}
 sample(dt:number,i:DribbleInput,s:DribbleSettings,c:DribbleCapability,precisionDead?:number){
  const raw=Math.hypot(i.x,i.z)
  const m=clamp(raw*s.sensitivity)
  const active=(precisionDead===undefined?m>s.dead:raw>precisionDead)&&!i.brake
  const ux=active?i.x/raw:0,uz=active?i.z/raw:0
  const yaw=active?Math.atan2(ux,uz):this.lastAngle
  const turn=active&&this.hadIntent?angle(yaw,this.lastAngle):0
  const change=active?clamp((m-this.lastMagnitude)/dt,-8,8):0
  const fine=!!i.fine&&!i.sprint&&!i.brake
  if(fine&&!this.lastFine)this.entryTime=.28
  else this.entryTime=Math.max(0,this.entryTime-dt)
  if(this.lastFine&&!fine)this.releaseTime=.24
  else this.releaseTime=Math.max(0,this.releaseTime-dt)
  this.lastAngle=yaw;this.hadIntent=active;this.lastMagnitude=m;this.lastFine=fine
  this.fineBlend=mix(this.fineBlend,fine?clamp(s.finesse,0,1.35):0,1-Math.exp(-dt*(fine?22:34)))
  const fast=i.sprint&&!fine
  const effort=this.fineBlend
  this.twistRate=mix(this.twistRate,Math.abs(turn)/dt,1-Math.exp(-dt*20))
  // Continuous piecewise meter-per-second curve. Normal high stick stays near
  // the V6 pace; only the lowest third reserves travel for true micro steps.
  const range=(a:number,b:number)=>clamp((m-a)/Math.max(.03,b-a))
  const speed=!active?0:m<s.micro?mix(0,.69,range(s.dead,s.micro)):
    m<s.close?mix(.69,2.25,range(s.micro,s.close)):
    m<s.dynamic?mix(2.25,3.1875,range(s.close,s.dynamic)):mix(3.1875,3.75,range(s.dynamic,1))
  const burst=fast?clamp(this.releaseTime/.24):0
  const pivot=clamp(this.twistRate*.073)
  const slow=clamp((s.close-m)/Math.max(.05,s.close-s.dead))
  const finesse=clamp(effort)
  const speedFactor=1+(c.pace-.64)*.23
  const cadence=s.cadence*(1+(c.dexterity-.64)*.24)
  const targetSpeed=(!active?0:i.movePace!==undefined?i.movePace*(1-.46*finesse):fast?speed*mix(1,5.5/3.75,i.sprintEffort??1):speed*(1-.46*finesse))*speedFactor
  return {x:ux,z:uz,m,yaw,turn,active,fine:finesse,fineRequested:fine,entry:fine?clamp(this.entryTime/.28):0,burst,pivot,
   speed:targetSpeed,acceleration:s.accel*(1+.29*burst+.13*finesse+.028*slow*Math.max(0,change)),
   braking:s.decel*(1+.22*finesse+.20*pivot),inertia:s.inertia,
   gait:{weight:fast?0:clamp(.92*slow+.9*finesse),fine:finesse,cadence,strideMin:s.strideMin,strideMax:s.strideMax,pelvis:s.pelvis,torso:s.torso}}
 }
}
export type AdaptiveFrame=ReturnType<AdaptiveIntent['sample']>
export type TweakGait=AdaptiveFrame['gait']

/** Chooses a reachable boot and a contact surface in body-relative coordinates.
 * It returns intent only; never moves a bone or writes to Rapier. */
export function chooseBoot(a:{lateral:number;forward:number;exit:number;back:number;preferred:Side;support:Side|0;
 last:Side|0;lastAge:number;speed:number;gap:number;fine:number;precision:number;weakFoot:number;strongBias?:number}):{side:Side;surface:Surface}{
 const retreat=a.back<-.52&&a.gap<.46&&a.speed<1.38&&a.forward>-.13
 let chosen:{side:Side;surface:Surface}={side:a.preferred,surface:'laces'},best=-Infinity
 for(const side of [a.preferred,-a.preferred as Side]){
  // A loaded foot may be geometrically closer, but favor the free foot unless
  // it would have to cross the body. Near the end of stance the cost is lower.
  const rest=side*.128
  const reachCost=Math.abs(a.lateral-rest)*3.15
  const crossed=Math.max(0,-a.lateral*side-.055)*4.5
  const supportCost=side===a.support?.31:0
  const recoverCost=side===a.last?clamp((.29-a.lastAge)/.29)*.32:0
  const score=-reachCost-crossed-supportCost-recoverCost+(side===a.preferred?.13+.32*(a.strongBias??0):.10*a.weakFoot-.09)
  if(score<=best)continue
  best=score
  const threshold=.43-.16*a.fine-.09*a.precision
  const surface=retreat?'sole':Math.abs(a.exit)>threshold?(a.exit*side>0?'outside':'inside'):'laces'
  chosen={side,surface}
 }
 return chosen
}

export function softRelease(frame:AdaptiveFrame,worldSpeed:number,s:DribbleSettings,c:DribbleCapability,weak:boolean,cut:number,gap=.38){
 // Relative rollout, not a position controller. With no contact the ball
 // continues independently. Poorer control leaves a heavier, riskier touch.
 const fine=frame.fine,skill=c.precision*(weak?mix(.6,1,c.weakFoot):1)
 const margin=clamp((.21+.16*worldSpeed-.14*fine)*(1+(.64-skill)*.42)*s.distance,.075,.94)
 const extra=Math.sqrt(2*2.35*margin)
 const spacePenalty=clamp((gap-.39)*2.5,0,.35)*fine
 return clamp((.34+Math.max(worldSpeed,Math.min(frame.speed,worldSpeed+.32))*.67+extra*.51-.21*fine-spacePenalty)*s.power*(1-.22*Math.min(1,Math.abs(cut))),.32,3.8)
}
