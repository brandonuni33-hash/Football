/** The button gates intentional contacts, not the physics. This controller
 * owns no ball reference and can also consume an AI's normalized stick. */
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const range=(v:number,a:number,b:number)=>clamp((v-a)/(b-a),0,1)
const damp=(a:number,b:number,rate:number,dt:number)=>a+(b-a)*(1-Math.exp(-rate*dt))

export type BodyBallTuning={bodyPace:number;bodySteps:number;bodySway:number;bodyResponse:number}
export const bodyBallDefaults:BodyBallTuning={bodyPace:.81,bodySteps:1.16,bodySway:1,bodyResponse:1}
export class BodyBallDissociation {
 held=false
 began=false
 justReleased=false
 restart=0
 pose={weight:0,hip:0,shoulders:0,load:0,lean:0}
 pace=1
 stride=1
 cadence=1
 private priorX=0
 private priorZ=0
 private hadIntent=false

 reset(){
  this.held=this.began=this.justReleased=this.hadIntent=false
  this.restart=this.priorX=this.priorZ=0
  this.pace=this.stride=this.cadence=1
  this.pose.weight=this.pose.hip=this.pose.shoulders=this.pose.load=this.pose.lean=0
 }
 step(dt:number,held:boolean,x:number,z:number,mag:number,vx:number,vz:number,yaw:number,s:BodyBallTuning){
  this.began=held&&!this.held
  this.justReleased=!held&&this.held
  this.held=held
  if(held)this.restart=0
  else if(this.justReleased)this.restart=.32
  else this.restart=Math.max(0,this.restart-dt)
  const speed=Math.hypot(vx,vz)
  const moving=mag>.08
  this.pose.weight=damp(this.pose.weight,held?1:0,(held?18:22)*s.bodyResponse,dt)
  if(held&&moving&&this.began)this.hadIntent=false
  const support=range(speed,.10,.95)*(1-.55*range(speed,2.4,5.7))
  const ux=speed>.28?vx/speed:Math.sin(yaw),uz=speed>.28?vz/speed:Math.cos(yaw)
  const lateral=moving?(x*uz-z*ux):0
  const edge=moving&&this.hadIntent?x*this.priorZ-z*this.priorX:0
  const load=held&&moving?clamp(lateral*.72+edge*.68,-1,1)*support*Math.min(1,mag*1.65)*s.bodySway:0
  this.pose.load=damp(this.pose.load,load,19*s.bodyResponse,dt)
  this.pose.hip=damp(this.pose.hip,this.pose.load*.22,22*s.bodyResponse,dt)
  // Counter-rotation catches the shift after the hip and tracks reversals.
  this.pose.shoulders=damp(this.pose.shoulders,-this.pose.load*.31,11*s.bodyResponse,dt)
  this.pose.lean=damp(this.pose.lean,Math.abs(this.pose.load)*.032,15*s.bodyResponse,dt)
  this.hadIntent=moving;this.priorX=x;this.priorZ=z
  const quick=1-.72*range(speed,2.35,5.8)
  const gain=this.pose.weight*quick
  this.pace=1-(1-s.bodyPace)*gain
  this.stride=1-.18*gain
  this.cadence=1+(s.bodySteps-1)*gain
  return this
 }
 /** Exported for the owner of the actual contact planner to consume the
  * first verified post-release touch, not just a started foot animation. */
 landedTouch(){this.restart=0}
}
export type BodyPose=BodyBallDissociation['pose']
