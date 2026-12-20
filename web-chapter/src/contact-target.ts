import type {ReceiveGesture} from './oriented-touch'
import {Vector3} from 'three'
export type Surface = 'laces'|'inside'|'outside'|'sole'
export type Side=1|-1
export const BALL_RADIUS=.115
export type StepLanding={x:number;z:number;yaw:number;blend:number}
export type ContactTarget={strongWalk?:boolean;pocket?:boolean;landing?:StepLanding,receive?:ReceiveGesture,sweep?:number,outsideTouch?:number,microTurn?:boolean,cut:number,pivot:boolean,side:Side,surface:Surface,weight:number,x:number,y:number,z:number,yaw:number}
// Contact points in the unmirrored boot's local coordinates (metres).
export function bootSurface(side:Side,surface:Surface){
 switch(surface){
 case 'inside':return {pad:new Vector3(-side*.052,-.038,.09),normal:new Vector3(-side,0,0),yaw:side*.95}
 case 'outside':return {pad:new Vector3(side*.053,-.036,.10),normal:new Vector3(side,0,0),yaw:-side*.8}
 case 'sole':return {pad:new Vector3(0,-.08,.072),normal:new Vector3(0,-1,0),yaw:0}
 default:return {pad:new Vector3(0,-.045,.186),normal:new Vector3(0,0,1),yaw:0}
 }
}

/** In the player's local frame +X is left. For the selected shoe, an exit
 * toward its own side uses the outer edge, toward the other side the inside. */
export function directedBootSurface(side:Side,lateralIntent:number,dead=.26):Surface|undefined{
 return Math.abs(lateralIntent)<dead?undefined:(side*lateralIntent>0?'outside':'inside')
}
