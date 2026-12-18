import type {StepTarget} from './close-step'
import type {Side} from './contact-target'
const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const smooth=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}

/** Alternating load for a loose ready stance, not a kick. One boot lifts,
 * lands softly and takes the weight before the other starts. */
export class FineAppuis {
 phase=0
 count=0
 side:Side=1
 private amount=0
 private rate=4.8
 private yaw=0
 private homeX=0
 private homeZ=0
 private bias=0
 private grounded=true
 private brace=0
 get braced(){return this.brace>0}
 private target:StepTarget={side:1,x:0,y:.081,z:0,yaw:0,weight:0,hip:0,shoulder:0,rhythm:true,load:0}
 reset(){this.cancel();this.count=0;this.brace=0}
 cancel(){this.phase=0;this.side=1;this.amount=0;this.grounded=true}
 sample(dt:number,active:boolean,gap:number,speed:number,fine:number,cadence:number,px:number,pz:number,yaw:number,ballX:number,ballZ:number,ballVX=0,ballVZ=0){
  const dx=ballX-px,dz=ballZ-pz,squared=ballVX*ballVX+ballVZ*ballVZ
  const eta=squared>2.65*2.65?-(dx*ballVX+dz*ballVZ)/squared:-1
  // A genuinely incoming ball makes the player plant, not drum into it.
  // This changes only the pose. Rapier is still the collision authority.
  if(active&&eta>0&&eta<.235&&Math.hypot(dx+ballVX*eta,dz+ballVZ*eta)<.35)this.brace=.24
  else this.brace=Math.max(0,this.brace-dt)
  const wanted=active&&gap<.86&&speed<.34&&this.brace===0
  this.rate+=(clamp(4.8*cadence,3.8,5.75)-this.rate)*(1-Math.exp(-dt*12))
  this.amount+=(+(wanted)-this.amount)*(1-Math.exp(-dt*(wanted?21:this.brace>0?51:23)))
  if(!wanted&&this.amount<.025){this.phase=0;this.grounded=true;return}
  if(this.grounded){
   this.yaw=yaw
   const c=Math.cos(yaw),s=Math.sin(yaw)
   const ballSide=clamp((c*(ballX-px)-s*(ballZ-pz))/.48,-1,1)
   // Keep the leading foot from stepping through the ball. Our pose favors
   // feet beside and behind the ball, not a robotic straight-ahead alignment.
   this.bias=ballSide
   const width=.117+.018*(1-this.side*ballSide)
   const depth=.025-this.side*.034
   this.homeX=px+c*width*this.side+s*depth
   this.homeZ=pz-s*width*this.side+c*depth
   this.grounded=false
  }
  const phase=this.phase
  const lift=Math.pow(Math.sin(Math.PI*clamp(phase/.72)),1.28)
  const w=this.amount
  const swing=lift*w
  const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
  const slip=(.018+.016*Math.abs(this.bias))*this.side*swing
  const swingDepth=.022*swing*(1-.38*this.side*this.bias)
  const shift=this.side*w*(.64+.36*Math.sin(phase*Math.PI))
  const result=this.target
  result.side=this.side
  result.x=this.homeX+c*slip+s*swingDepth
  result.z=this.homeZ-s*slip+c*swingDepth
  // About 5–7 cm of visible free-foot lift without a two-foot hop.
  result.y=.081+( .051+.018*clamp(fine))*swing
  result.yaw=this.yaw+this.side*(.09+.13*lift)*w
  result.weight=w*smooth(phase/.16)*(1-.66*smooth((phase-.73)/.27))
  result.hip=shift*.092
  // Counter-movement peaks slightly after the foot. Soften the transition
  // across beats instead of snapping the upper body when support changes.
  result.shoulder=-this.side*w*Math.sin(Math.PI*clamp((phase-.10)/.97))*.138
  result.load=shift
  this.phase+=dt*this.rate*(wanted?1:1.26)
  if(this.phase>=1){
   if(wanted)this.count++
   this.phase-=1;this.side=this.side===1?-1:1;this.grounded=true
   if(!wanted){this.amount*=.4}
  }
  return result
 }
}

/** Free play only. A sole pull requires a clear backward stick command.
 * Neutral, slowing and holding Toucher fin never plan an automatic sole tap. */
export function requestedSole(fine:boolean,mag:number,back:number){
 return fine&&mag>=.28&&back<-.65
}
