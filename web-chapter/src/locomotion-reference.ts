import {AdaptiveIntent,adaptiveDefaults,labCapability} from './adaptive-dribble'
import {BodySteering} from './body-steering'
import {secureDead} from './near-possession'
import {angleDelta,gaitLabel,locomotionStep,type LocoRoot} from './locomotion-engine'
import type {FootballPaceProfile} from './lab-physical-profile'

const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const smooth=(v:number,lo:number,hi:number)=>{const t=clamp((v-lo)/(hi-lo),0,1);return t*t*(3-2*t)}
export type ReferenceIntent={x:number;z:number;sprint?:boolean;sprintEffort?:number;movePace?:number;analogMovement?:boolean}

/** A/B reference: the layered Dribble Lab intent and integration from
 * 37857db, projected onto empty ground (no possession, contacts or assistance).
 * Same scalar curve, sprint cut, linear velocity cap and BodySteering. */
export class ReferenceLocomotion {
 private readonly adapt=new AdaptiveIntent()
 private readonly heading=new BodySteering()
 private stamina=1
 raw=0; target=0; speed=0;requested=Math.PI/2;actual=Math.PI/2;acceleration=0;turnAngle=0;braking=0;localX=0;localZ=0;phase='Arrêt';angularSpeed=0
 reset(){
  this.adapt.reset();this.heading.reset();this.stamina=1
  this.raw=this.target=this.speed=this.acceleration=this.turnAngle=this.braking=this.localX=this.localZ=this.angularSpeed=0
  this.requested=this.actual=Math.PI/2;this.phase='Arrêt'
 }
 tick(p:LocoRoot,i:ReferenceIntent,settings=adaptiveDefaults,phys?:FootballPaceProfile){
  const step=locomotionStep,raw=Math.hypot(i.x,i.z),magnitude=clamp(raw,0,1)
  const profile=this.adapt.sample(step,i,settings,labCapability)
  if(phys){
   this.stamina=clamp(this.stamina+step*(i.sprint?-.054/phys.enduranceFactor:.083*phys.enduranceFactor),0,1)
   profile.speed*=phys.speedFactor*(i.sprint?1-.13*smooth(1-this.stamina,.42,1):1)
   profile.acceleration*=phys.accelerationFactor
  }
  const micro=raw>secureDead&&raw<.247&&!i.sprint
  const ux=micro?i.x/raw:profile.active?profile.x:magnitude>.05?i.x/magnitude:p.fx
  const uz=micro?i.z/raw:profile.active?profile.z:magnitude>.05?i.z/magnitude:p.fz
  const oldSpeed=Math.hypot(p.vx,p.vz)
  const wanted=Math.max(profile.speed,micro?clamp((raw-secureDead)*1.62+.023*smooth(raw,secureDead,.049),0,.37):0)
  const cutting=profile.active&&oldSpeed>.65?clamp((1-(p.vx*ux+p.vz*uz)/oldSpeed)*.65,0,1):0
  const brake=i.sprint&&cutting>.4?cutting*.34:0
  const speed=wanted*(1-brake)
  let dx=ux*speed-p.vx,dz=uz*speed-p.vz
  const cap=(wanted===0?16:9.8)*step*(wanted<oldSpeed||cutting>.48?profile.braking:profile.acceleration)/profile.inertia
  const acc=Math.hypot(dx,dz)
  if(acc>cap){dx*=cap/acc;dz*=cap/acc}
  p.vx+=dx;p.vz+=dz;p.x=clamp(p.x+p.vx*step,-15.55,15.55);p.z=clamp(p.z+p.vz*step,-7.72,7.72)
  if(Math.abs(p.x)>=15.55)p.vx=0
  if(Math.abs(p.z)>=7.72)p.vz=0
  const steer=micro?Math.max(raw,.129):profile.active?profile.m:0
  const dir=this.heading.step(step,ux*steer,uz*steer,p.vx,p.vz,false)
  p.fx=dir.x;p.fz=dir.z
  this.speed=Math.hypot(p.vx,p.vz);this.raw=magnitude;this.target=speed
  if(raw>.001)this.requested=Math.atan2(i.x,i.z)
  if(this.speed>.005)this.actual=Math.atan2(p.vx,p.vz)
  this.turnAngle=angleDelta(this.requested,this.actual);this.braking=wanted===0&&oldSpeed>0?1:brake
  this.localX=p.vx*p.fz-p.vz*p.fx;this.localZ=p.vx*p.fx+p.vz*p.fz
  this.angularSpeed=this.heading.rate;this.acceleration=(this.speed-oldSpeed)/step;this.phase=gaitLabel(this.speed)
 }
}
