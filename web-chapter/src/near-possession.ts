/** A small-stick possession preference changes the player's approach, not the
 * ball's free-flight state. An owner is not a predicted receiver. */
type Vec={x:number;z:number}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const ease=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
export const secureStick=.22
export const secureDead=.029
export function possessionWeight(stick:number,dead:number){
 return ease((stick-dead)/.036)*(1-ease((stick-secureStick)/.025))
}
export function approachToKeep(input:Vec,ball:Vec,gap:number,speed:number,weight:number,owned:boolean,turnSign:number,pocketSide:number){
 const rx=ball.x/Math.max(.01,gap),rz=ball.z/Math.max(.01,gap)
 const along=input.x*rx+input.z*rz
 const pressure=ease((gap-.245)/.19)*weight
 let x=input.x,z=input.z
 if(owned&&along<.16){
  // Let the player take a curved step around the ball instead of taking
  // a step away from it. The thumb still controls the tangential movement.
  const keep=pressure*clamp((.16-along)*1.2)
  x+=rx*(.47-along)*keep;z+=rz*(.47-along)*keep
  if(Math.hypot(x,z)<.28){x+=rz*turnSign*.28*keep;z-=rx*turnSign*.28*keep}
 }
 const guide=pressure*(owned?.47:.28)
 const gx=ball.x-input.z*pocketSide*.145,gz=ball.z+input.x*pocketSide*.145
 const aim=Math.max(.045,Math.hypot(gx,gz))
 x=x*(1-guide)+gx/aim*guide;z=z*(1-guide)+gz/aim*guide
 let d=Math.max(.055,Math.hypot(x,z))
 x/=d;z/=d
 // At the edge of reachable control, advance toward the free-running ball.
 // Only the player gets a correction; no force is applied to the sphere.
 const keepNear=owned?ease((gap-.365)/.13)*weight:0
 x=x*(1-keepNear)+rx*keepNear;z=z*(1-keepNear)+rz*keepNear
 d=Math.max(.045,Math.hypot(x,z))
 return {x:x/d,z:z/d,speed:speed*(1+.28*keepNear)}
}
export function controlPocketExit(input:Vec,ball:Vec,speed:number,curved:boolean,turnSign:number){
 const range=Math.max(.02,Math.hypot(ball.x,ball.z)),rx=ball.x/range,rz=ball.z/range
 const tx=rz,tz=-rx
 const along=input.x*rx+input.z*rz,cross=input.x*tx+input.z*tz
 let x=input.x,z=input.z
 const back=Math.min(0,x*rx+z*rz)
 x-=rx*back;z-=rz*back
 if(Math.hypot(x,z)<.26){
  const turn=Math.abs(cross)>.07?Math.sign(cross):turnSign
  x=tx*turn*.42+rx*.16;z=tz*turn*.42+rz*.16
 }
 const d=Math.max(.025,Math.hypot(x,z))
 const room=clamp(.31-range,0,.13)*1.28
 const pace=curved?clamp((.24+speed*.68+room)*.81,.16,.90):clamp(.147+speed*.87+room*.84,.14,1.14)
 return {x:x/d*pace,z:z/d*pace}
}

/** Restrain the carrier's velocity around a ball already held nearby.
 * This never sets a position or writes to the sphere. The tangent remains
 * playable, so the player can feint without chasing through the ball. */
export function fineStandVelocity(desired:Vec,ballDelta:Vec,ballVelocity:Vec,gap:number,weight:number,forward:Vec,stick:Vec){
 if(weight<=0||gap<.02)return desired
 const rx=ballDelta.x/gap,rz=ballDelta.z/gap
 const rolling=clamp(ballVelocity.x*rx+ballVelocity.z*rz,-.28,.47)
 const radial=desired.x*rx+desired.z*rz-rolling
 // Even on fast heading changes there is room for the lifted toe ahead of
 // the hips. At the outer edge, stay near the ball rather than running off.
 const upper=clamp((gap-.365)*6.8,-.25,1.3)
 const lower=Math.min(upper,clamp((gap-.495)*6.8,-1.3,.24))
 const adjusted=(clamp(radial,lower,upper)-radial)*weight
 const x=desired.x+rx*adjusted,z=desired.z+rz*adjusted
 // Also keep the side the carrier started on. A steady forward thumb
 // must not slowly turn a tangent into walking around and past the ball.
 const ahead=ballDelta.x*forward.x+ballDelta.z*forward.z
 const direct=clamp(stick.x*forward.x+stick.z*forward.z)
 const plane=.103+.190*ease(direct)
 const forwardSpeed=x*forward.x+z*forward.z
 const rollingForward=clamp(ballVelocity.x*forward.x+ballVelocity.z*forward.z,-.24,.47)
 const cap=rollingForward+clamp((ahead-plane)*7.5,-.21,1.3)
 const excess=Math.max(0,forwardSpeed-cap)*weight
 return {x:x-forward.x*excess,z:z-forward.z*excess}
}

/** In the smallest ring, negotiate the next step around an owned ball.
 * Match the ball while it rolls and don't let a free stride run past it. */
export function connectedWalkVelocity(wanted:Vec,thumb:Vec,delta:Vec,roll:Vec,gap:number,speed:number,weight:number,side:number){
 if(gap<.025||weight<=0)return wanted
 const rx=delta.x/gap,rz=delta.z/gap
 const along=thumb.x*rx+thumb.z*rz
 const moving=roll.x*thumb.x+roll.z*thumb.z
 const work=clamp(speed,.04,.48)
 const follow=clamp(moving+.045,.045,work*1.12)
 const room=clamp((gap-.31)*3,-.17,.43)
 // A reversal starts by opening the loaded hip beside the ball, rather
 // than abandoning it or asking the ball to roll through the support leg.
 const pivot=ease((-along-.11)/.66)*ease((gap-.15)/.17)
 const tx=rz*side,tz=-rx*side
 const mix=ease((gap-.27)/.17)*.40
 const pivotSpeed=pivot*(.19+work*.91)
 const followShare=1-pivot*.24
 const x=thumb.x*(follow*(1-mix)*followShare)+rx*(room+follow*mix)+tx*pivotSpeed
 const z=thumb.z*(follow*(1-mix)*followShare)+rz*(room+follow*mix)+tz*pivotSpeed
 return {x:wanted.x+(x-wanted.x)*weight,z:wanted.z+(z-wanted.z)*weight}
}

export function connectedTouchExit(thumb:Vec,delta:Vec,pace:number,side:number){
 const gap=Math.max(.02,Math.hypot(delta.x,delta.z))
 const rx=delta.x/gap,rz=delta.z/gap
 const back=-(thumb.x*rx+thumb.z*rz)
 // A little negative radial speed is safe when there is space between the
 // hips and ball. On a tight reversal route the ball around the near leg.
 const trim=Math.max(0,back-clamp((gap-.145)*3.1,.07,.63))
 let x=thumb.x+rx*trim,z=thumb.z+rz*trim
 const turn=thumb.x*rz-thumb.z*rx
 if(trim>.28){
  const around=(Math.abs(turn)>.08?Math.sign(turn):side)*trim*.87
  x+=rz*around;z-=rx*around
 }
 const l=Math.max(.015,Math.hypot(x,z))
 return {x:x/l*pace,z:z/l*pace}
}

/** Outside the micro ring, keep a walking carrier in reach. The radius is
 * managed by stride velocity, not by moving or pulling the ball. */
export function retainSlowCarry(wanted:Vec,thumb:Vec,delta:Vec,roll:Vec,gap:number,side:number){
 if(gap<.035)return wanted
 const rx=delta.x/gap,rz=delta.z/gap
 const along=wanted.x*rx+wanted.z*rz,rolling=roll.x*rx+roll.z*rz
 const limitAway=clamp((gap-.365)*6.8,-1.15,1.30)
 const limitIn=Math.max(limitAway,clamp((gap-.19)*7.5,-.30,1.9))
 const next=clamp(along-rolling,limitAway,limitIn)+rolling
 const align=thumb.x*rx+thumb.z*rz
 const turn=thumb.x*rz-thumb.z*rx
 const around=align<-.48&&Math.abs(turn)<.22?(1-ease(Math.abs(turn)/.22))*ease((-align-.48)/.45)*.38*side:0
 const tighten=1-.78*ease((gap-.37)/.19)
 return {x:rx*next+(wanted.x-rx*along)*tighten+rz*around,z:rz*next+(wanted.z-rz*along)*tighten-rx*around}
}
