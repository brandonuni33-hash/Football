export type CitySteering={x:number;z:number}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
/** The match can assist a foot contact, not commandeer the player heading.
 * Limit only the assistance vector. The existing acceleration and foot solver still apply. */
export function citySteering(target:CitySteering,thumb:CitySteering,desired:number,owned:boolean,along:number,precision=0,closeOwned=owned){
 const {x,z}=thumb
 if(desired<=0)return {x:0,z:0}
 if(!owned)return {x:x*desired,z:z*desired}
 let closeX=x*desired,closeZ=z*desired
 if(precision>0&&closeOwned){
  // One longitudinal request from the stick. A close contact can shorten a
  // stride or shift it slightly, but cannot take over the movement on a turn.
  const turn=clamp((1-along)/1.2,0,1)
  const projection=target.x*x+target.z*z
  const sideways=target.x*z-target.z*x
  const room=1-.72*turn
  const longitudinal=desired+clamp(projection-desired,-desired*.34,desired*.08)*room
  const lateral=Math.min(.14,desired*.16)*room
  const side=clamp(sideways,-lateral,lateral)
  closeX=x*longitudinal+z*side;closeZ=z*longitudinal-x*side
 }
 const magnitude=Math.hypot(target.x,target.z)
 const turn=clamp((1-along)/1.2,0,1)
 const projection=target.x*x+target.z*z
 const forward=clamp(projection,0,desired*1.14)
 const sideways=target.x*z-target.z*x
 // Keep small placement adjustments, but remove wrong-way travel on decisive turns.
 const offCourse=clamp((.88-projection/Math.max(.001,magnitude))/.92,0,1)
 // Keep lateral/reversing movement available throughout the cut, not only
 // on its first frame, even when the previous touch is still rolling.
 const floor=Math.min(desired*.76,Math.max(desired*.48,magnitude*.70))*Math.max(turn,offCourse)
 const longitudinal=Math.max(floor,forward)
 const lateral=Math.min(.32,longitudinal*(.50-.30*turn))
 const side=clamp(sideways,-lateral,lateral)
 const tx=x*longitudinal+z*side,tz=z*longitudinal-x*side
 return {x:tx+(closeX-tx)*precision,z:tz+(closeZ-tz)*precision}
}
