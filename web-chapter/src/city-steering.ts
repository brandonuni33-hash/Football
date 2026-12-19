export type CitySteering={x:number;z:number}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
/** The match can assist a foot contact, not commandeer the player heading.
 * Limit only the assistance vector. The existing acceleration and foot solver still apply. */
export function citySteering(target:CitySteering,thumb:CitySteering,desired:number,owned:boolean,along:number){
 const {x,z}=thumb
 if(desired<=0)return {x:0,z:0}
 if(!owned)return {x:x*desired,z:z*desired}
 // One longitudinal request from the stick. A close contact can shorten a
 // stride or shift it slightly, but cannot take over the movement on a turn.
 const turn=clamp((1-along)/1.2,0,1)
 const projection=target.x*x+target.z*z
 const sideways=target.x*z-target.z*x
 const room=1-.72*turn
 const longitudinal=desired+clamp(projection-desired,-desired*.34,desired*.08)*room
 const lateral=Math.min(.14,desired*.16)*room
 const side=clamp(sideways,-lateral,lateral)
 return {x:x*longitudinal+z*side,z:z*longitudinal-x*side}
}
