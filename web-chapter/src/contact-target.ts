import {Vector3} from 'three'
export type Surface = 'laces'|'inside'|'outside'|'sole'
export type Side=1|-1
export const BALL_RADIUS=.115
export type ContactTarget={sweep?:number,cut:number,pivot:boolean,side:Side,surface:Surface,weight:number,x:number,y:number,z:number,yaw:number}
// Contact points in the unmirrored boot's local coordinates (metres).
export function bootSurface(side:Side,surface:Surface){
 switch(surface){
 case 'inside':return {pad:new Vector3(-side*.045,-.038,.09),normal:new Vector3(-side,0,0),yaw:side*.95}
 case 'outside':return {pad:new Vector3(side*.046,-.036,.10),normal:new Vector3(side,0,0),yaw:-side*.8}
 case 'sole':return {pad:new Vector3(0,-.075,.072),normal:new Vector3(0,-1,0),yaw:0}
 default:return {pad:new Vector3(0,-.045,.178),normal:new Vector3(0,0,1),yaw:0}
 }
}
