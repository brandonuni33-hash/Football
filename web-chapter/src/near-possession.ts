/** A small-stick possession preference changes the player's approach, not the
 * ball's free-flight state. An owner is not a predicted receiver. */
type Vec={x:number;z:number}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const ease=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
export const secureStick=.35
export function possessionWeight(stick:number,dead:number){
 return ease((stick-dead)/.04)*(1-ease((stick-secureStick)/.025))
}
export function approachToKeep(input:Vec,ball:Vec,gap:number,speed:number,weight:number,owned:boolean,turnSign:number,pocketSide:number){
 const rx=ball.x/Math.max(.01,gap),rz=ball.z/Math.max(.01,gap)
 const along=input.x*rx+input.z*rz
 const pressure=ease((gap-.31)/.24)*weight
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
 const keepNear=owned?ease((gap-.43)/.165)*weight:0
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
 const pace=curved?clamp((.28+speed*.61+room)*.81,.23,.90):clamp(.33+speed*.79+room,.23,1.14)
 return {x:x/d*pace,z:z/d*pace}
}
