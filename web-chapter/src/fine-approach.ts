type Vec={x:number;z:number}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
/** A velocity-only gate. Brake before a plane ahead of the ball carrier;
 * neither the player nor the ball is teleported across that plane. */
export function keepBallAhead(v:Vec,axis:Vec,delta:Vec,roll:Vec,room:number,dt:number,braking=9){
 const ahead=delta.x*axis.x+delta.z*axis.z
 const moving=roll.x*axis.x+roll.z*axis.z
 const margin=ahead-room
 const cap=moving+Math.min(Math.sqrt(2*braking*Math.max(0,margin)),Math.max(0,margin)/dt)
 const along=v.x*axis.x+v.z*axis.z
 const cut=Math.max(0,along-Math.max(-.25,cap))
 return {x:v.x-axis.x*cut,z:v.z-axis.z*cut}
}

/** Retain forward momentum as available space disappears. An approaching
 * foot plants beside the ball, never on a trajectory through its center. */
export function loadedFineStep(v:Vec,axis:Vec,delta:Vec,roll:Vec,frame:number,dt:number){
 const ahead=delta.x*axis.x+delta.z*axis.z
 const lateral=delta.x*axis.z-delta.z*axis.x
 const ballForward=Math.max(0,roll.x*axis.x+roll.z*axis.z)
 const chase=clamp((ahead-.37)*3.25,0,2.1)
 const forward=clamp(v.x*axis.x+v.z*axis.z,0,Math.max(.16,1.70-frame*2.55,Math.min(3.35,ballForward+chase)))
 const length=Math.hypot(delta.x,delta.z)
 const side=clamp((lateral-(lateral>=0?.075:-.075))*3,-.24,.24)
 const wanted={x:axis.x*forward+axis.z*side,z:axis.z*forward-axis.x*side}
 if(length>.025&&length<.42){
  const n={x:delta.x/length,z:delta.z/length}
  const out=keepBallAhead(wanted,n,delta,roll,.305,dt,6.7)
  wanted.x=out.x;wanted.z=out.z
 }
 return keepBallAhead(wanted,axis,{x:axis.x*ahead,z:axis.z*ahead},roll,.29,dt,6.7)
}
