const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
const arc=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const move=(a:number,b:number,limit:number)=>a+clamp(b-a,-limit,limit)

/** Lab-only heading. Humanoid rig, animation library and physical control
 * remain shared. Work in a circular angle so crossing -π never flips the body. */
export class BodySteering {
 yaw=Math.PI/2
 rate=0
 lean=0
 private side=1
 private goal=Math.PI/2
 private gather=0
 reset(yaw=Math.PI/2){this.yaw=yaw;this.rate=0;this.side=1;this.lean=0;this.gather=0;this.goal=yaw}
 step(dt:number,x:number,z:number,vx:number,vz:number,gathering:boolean){
  const speed=Math.hypot(vx,vz),m=Math.hypot(x,z)
  this.gather+=(Number(gathering)-this.gather)*(1-Math.exp(-dt*12))
  let target=this.yaw
  if(m>.12){
   const intent=Math.atan2(x,z)
   if(speed>.28){
    const moving=Math.atan2(vx,vz)
    let diff=arc(intent,moving)
    if(Math.abs(diff)>Math.PI-.09)diff=Math.abs(diff)*this.side
    // Give the chest a head start, but don't spin away from the ball while
    // stepping to gather it. At a standstill the stick owns the heading.
    const natural=clamp(.66-speed*.075,.32,.61)
    const lead=natural+(.18-natural)*this.gather
    const intentMix=clamp((1.30-speed)/.97,0,1)
    target=moving+clamp(diff,-lead,lead)*(1-intentMix)+diff*intentMix
   }else target=intent
  }else if(speed>.38)target=Math.atan2(vx,vz)
  let path=arc(target,this.goal)
  if(Math.abs(path)>Math.PI-.10)path=Math.abs(path)*this.side
  this.goal+=path*(1-Math.exp(-dt*20))
  let err=arc(this.goal,this.yaw)
  const abs=Math.abs(err)
  if(abs>Math.PI-.10)err=abs*this.side
  else if(abs>.27)this.side=Math.sign(err)||this.side
  const stop=27
  const desired=Math.sign(err)*Math.min(8.2-2.4*this.gather,Math.sqrt(2*stop*abs),abs*15)
  this.rate=move(this.rate,desired,dt*27)
  // The target may cross the chest angle on a rapid switch. Decelerate
  // naturally instead of cutting the current rate to zero in one frame.
  let advance=this.rate*dt
  if(abs<.014&&Math.abs(this.rate)<.32){advance=err;this.rate=0}
  this.yaw+=advance
  const lean=clamp(advance/dt*.12,-.67,.67)*clamp(speed/.95,0,1)
  this.lean+=(lean-this.lean)*(1-Math.exp(-dt*12))
  return {x:Math.sin(this.yaw),z:Math.cos(this.yaw)}
 }
}
