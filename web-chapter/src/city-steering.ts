export type CitySteering={x:number;z:number}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
/** The match can assist a foot contact, not commandeer the player heading.
 * Limit only the assistance vector. The existing acceleration and foot solver still apply. */
export function citySteering(target:CitySteering,thumb:CitySteering,desired:number,owned:boolean,along:number){
 const {x,z}=thumb
 if(desired<=0)return {x:0,z:0}
 if(!owned)return {x:x*desired,z:z*desired}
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
 return {x:x*longitudinal+z*side,z:z*longitudinal-x*side}
}
