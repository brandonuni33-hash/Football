/** Horizontal kinematics, in m/s and radians; one fixed tick per simulation step.
 * No ball, renderer, bones or input device. Mutable state is owned by the caller. */
export const locomotionDefaults={
 maxSpeed:5.12,acceleration:12.0,deceleration:16.5,inertia:1,rotation:1,curve:1,deadZone:.055,turnBrake:.78,
}
export type LocomotionSettings=typeof locomotionDefaults
export type LocomotionInput={x:number;z:number}
export type LocoRoot={x:number;z:number;vx:number;vz:number;fx:number;fz:number}
export const locomotionStep=1/60
const PI=Math.PI,TAU=2*PI
const clip=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const smooth=(v:number)=>{const t=clip(v,0,1);return t*t*(3-2*t)}
const toward=(a:number,b:number,d:number)=>a+clip(b-a,-d,d)
export const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))

// Monotone cubic with shared slopes at the walk/jog/run/sprint boundaries.
// The physical-axis breakpoints are ~6%, 25%, 55%, and 85% with the default dead zone.
const xs=[0,.205,.524,.841,1]
const ys=[0,.135,.422,.722,1]
const ds=[.50,.77,.92,1.34,1.75]
export function speedTarget(raw:number,s:LocomotionSettings){
 const x=Math.pow(clip((raw-s.deadZone)/(1-s.deadZone),0,1),s.curve)
 const i=x<xs[1]?0:x<xs[2]?1:x<xs[3]?2:3
 const dx=xs[i+1]-xs[i],t=(x-xs[i])/dx,u=1-t
 return s.maxSpeed*(u*u*((1+2*t)*ys[i]+t*dx*ds[i]) + t*t*((3-2*t)*ys[i+1]-u*dx*ds[i+1]))
}
export function gaitLabel(speed:number){return speed<.035?'Arrêt':speed<1.38?'Marche':speed<2.66?'Trot':speed<4.06?'Course':'Sprint'}

export class LocomotionEngine {
 yaw=PI/2; angularSpeed=0
 raw=0; target=0; speed=0; requested=PI/2; actual=PI/2
 acceleration=0; turnAngle=0; braking=0; localX=0;localZ=0
 phase='Arrêt'; active=false
 private turnSide=1
 reset(yaw=PI/2){
  this.yaw=this.requested=this.actual=yaw
  this.angularSpeed=this.raw=this.target=this.speed=this.acceleration=this.turnAngle=this.braking=this.localX=this.localZ=0
  this.phase='Arrêt';this.active=false;this.turnSide=1
 }
 tick(root:LocoRoot,input:LocomotionInput,s:LocomotionSettings,dt=locomotionStep){
  const ox=root.vx,oz=root.vz,oldSpeed=Math.hypot(ox,oz),raw=Math.hypot(input.x,input.z)
  const target=speedTarget(raw,s)
  this.raw=Math.min(1,raw);this.target=target;this.active=target>0
  let vx=ox,vz=oz,turn=0,braking=0
  const inc=s.acceleration/s.inertia,dec=s.deceleration/s.inertia
  if(target>0){
   const ux=input.x/raw,uz=input.z/raw,along=ox*ux+oz*uz,across=ox*uz-oz*ux
   this.requested=Math.atan2(ux,uz)
   const movementYaw=oldSpeed>.06?Math.atan2(ox,oz):this.yaw
   turn=angleDelta(this.requested,movementYaw)
   const fast=smooth((oldSpeed-.55)/3.17),cut=smooth((Math.abs(turn)-.39)/2.35)
   // Resolve velocity along/across the requested direction. A hairpin first
   // eats the wrong-way component; a small adjustment need not slow down.
   braking=fast*cut*s.turnBrake
   const goal=target*(1-.64*braking)
   const forward=toward(along,goal,dt*(along<0||along>goal?dec:inc*(1-.46*braking)))
   const lateral=toward(across,0,dt*(inc*(.93+.47*(1-fast))+dec*.24*cut))
   vx=ux*forward+uz*lateral
   vz=uz*forward-ux*lateral
   const magnitude=Math.hypot(vx,vz),ceiling=Math.max(oldSpeed,target)
   if(magnitude>ceiling){vx*=ceiling/magnitude;vz*=ceiling/magnitude}
  }else if(oldSpeed>0){
   const remain=Math.max(0,oldSpeed-dec*dt)/oldSpeed
   vx*=remain;vz*=remain
   braking=Math.min(1,oldSpeed/.43)
  }
  const x=root.x+vx*dt,z=root.z+vz*dt
  root.x=clip(x,-15.55,15.55);root.z=clip(z,-7.72,7.72)
  root.vx=x===root.x?vx:0;root.vz=z===root.z?vz:0
  const speed=Math.hypot(root.vx,root.vz)
  if(speed>.005)this.actual=Math.atan2(root.vx,root.vz)
  // Aim the torso into the turn immediately at low speed. At pace, keep
  // a bounded lead over the actual trajectory. Neither pose nor IK can move the root.
  if(this.active||speed>.085){
   const leading=smooth((speed-.40)/3.55)
   let lead=angleDelta(this.requested,this.actual)
   if(Math.abs(lead)>PI-.10)lead=this.turnSide*Math.abs(lead)
   const goal=!this.active?this.actual:this.actual+lead*(1-.77*leading)
   let delta=angleDelta(goal,this.yaw)
   if(Math.abs(delta)>PI-.12)delta=this.turnSide*Math.abs(delta)
   else if(Math.abs(delta)>.24)this.turnSide=Math.sign(delta)
   const angularAccel=62*s.rotation
   const limit=(10.8-3.1*leading)*s.rotation
   const desired=Math.sign(delta)*Math.min(limit,Math.sqrt(2*angularAccel*Math.abs(delta)),delta===0?0:Math.abs(delta)*22)
   const angular=toward(this.angularSpeed,desired,dt*angularAccel)
   const change=angular*dt
   const snap=Math.sign(change)===Math.sign(delta)&&Math.abs(change)>=Math.abs(delta)
   this.yaw+=snap?delta:change
   this.angularSpeed=snap?0:angular
  }else this.angularSpeed=0
  if(this.yaw>PI)this.yaw-=TAU;else if(this.yaw< -PI)this.yaw+=TAU
  root.fx=Math.sin(this.yaw);root.fz=Math.cos(this.yaw)
  this.speed=speed;this.braking=braking;this.turnAngle=turn
  this.acceleration=(speed-oldSpeed)/dt
  this.localX=root.vx*root.fz-root.vz*root.fx
  this.localZ=root.vx*root.fx+root.vz*root.fz
  this.phase=gaitLabel(speed)
 }
}
