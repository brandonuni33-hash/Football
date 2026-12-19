import {Vector3,Quaternion,type Object3D,type Matrix4} from 'three'
import {BALL_RADIUS,bootSurface,type Side,type Surface} from './contact-target'
export const BOOT_CENTER=new Vector3(0,-.033,.063)
export const BOOT_CORE=[.032,.027,.096,.016] as const
const v=new Vector3()
/** Shared boot frame: same local origin and axes for authored surfaces and Rapier. */
export function bootFrame(matrix:Matrix4,center:Vector3,rotation:Quaternion,scale:Vector3){
 matrix.decompose(center,rotation,scale)
 center.copy(BOOT_CENTER).applyMatrix4(matrix)
}
export function worldSurface(foot:Object3D,side:Side,surface:Surface,pad:Vector3,normal:Vector3){
 const s=bootSurface(side,surface)
 pad.copy(s.pad).applyMatrix4(foot.matrixWorld)
 normal.copy(s.normal).transformDirection(foot.matrixWorld)
}
// The rounded Rapier core sits inside the authored leather, especially at
// the toe. Test the actual posed contact pad for every deliberate kick.
export function padContact(offset:Vector3,normal:Vector3){
 const length=offset.length(),error=Math.abs(length-BALL_RADIUS),alignment=offset.dot(normal)/Math.max(.0001,length)
 return {length,error,alignment,valid:error<=.013&&alignment>.86}
}
type Point={x:number;y:number;z:number}
export class SupportPlanner {
 loaded:Side|0=0
 anchor=new Vector3()
 private travel=0
 private ticks=0
 get age(){return this.ticks}
 reset(){this.loaded=0;this.ticks=0;this.travel=0;this.anchor.set(0,0,0)}
 sample(side:Side|0,feet:readonly Point[]){
  if(!side){this.loaded=0;this.ticks=0;return}
  const foot=feet[side===1?0:1]
  if(side!==this.loaded||!this.ticks){this.anchor.copy(foot);this.travel=0;this.ticks=1}
  else {this.travel=Math.hypot(foot.x-this.anchor.x,foot.z-this.anchor.z);this.ticks++}
  this.loaded=side
 }
 get slip(){return this.loaded?this.travel:0}
}
type TouchPlan={id:number;side:Side;surface:Surface;lead:number;prep:number;curved:boolean;locked:boolean}
export class TouchPlanner {
 private serial=0
 reset(){this.serial=0}
 next(a:{side:Side;surface:Surface;preferred:Side;support:Side|0;forward:number;lateral:number;stickAcross:number;gap:number;speed:number;arcRate:number;first:boolean;cut:boolean}):TouchPlan {
  let side=a.side
  // On the strong boot's reachable lane, keep the same foot even if the ball
  // is a few centimetres nearer the other. Never reach across a loaded leg.
  if(a.first&&a.speed<.62&&a.lateral*a.preferred>-.095&&
     a.lateral*a.preferred<.29&&a.gap<.46&&a.stickAcross*a.preferred<.45)side=a.preferred
  if(side===a.support&&a.speed>.45&&a.lateral*side<-.09)side=side===1?-1:1
  // During a curve, an outside presentation from across the body is
  // geometrically expensive; use the near foot before committing the swing.
  if(!a.first&&(a.cut||Math.abs(a.arcRate)>.40)&&a.stickAcross*side>.34&&a.lateral*side<-.052)side=side===1?-1:1
  const exit=a.stickAcross*side
  const surface:Surface=Math.abs(exit)>.28?(exit>0?'outside':'inside'):
   a.surface==='sole'?'inside':a.first&&a.lateral*side<.064?'inside':a.surface
  const curved=a.cut||Math.abs(a.arcRate)>.40
  const lead=Math.min(.09,.033+a.gap*.064+(curved?.011:0))
  return {id:++this.serial,side,surface,lead,prep:a.first?.058:curved?.078:.075,curved,locked:false}
 }
}
export type TouchTicket=ReturnType<TouchPlanner['next']>
export type ContactEntry={tick:number;id:number;kind:'touch'|'expired';foot:Side;support:Side|0;surface:Surface;
 toi?:number;gap?:number;alignment?:number;slip:number;proof?:'overlap'|'sweep';pre?:[number,number,number];
 impulse?:[number,number,number];visible?:number;physical?:boolean}
export class ContactResolver {
 private lastId=0
 private lastTick=-1
 reset(){this.lastId=0;this.lastTick=-1}
 /** Callback owns exactly one assisted impulse; existing Rapier solver remains
  * responsible for passive obstacles. Use post-solver velocity as the base. */
 resolve(id:number,tick:number,mass:number,post:Point,wanted:Point,maxDelta:number){
  if(id<=this.lastId||tick===this.lastTick)return undefined
  this.lastId=id;this.lastTick=tick
  const d=v.set(wanted.x-post.x,wanted.y-post.y,wanted.z-post.z).clampLength(0,maxDelta)
  return [d.x*mass,d.y*mass,d.z*mass] as [number,number,number]
 }
}
export class ContactJournal {
 private ring:ContactEntry[]=[]
 reset(){this.ring.length=0}
 add(e:ContactEntry){
  if(this.ring.length===256)this.ring.shift()
  this.ring.push(e)
 }
 visible(gap:number){const e=this.ring.at(-1);if(e?.kind==='touch'&&Number.isFinite(gap))e.visible=gap}
 read(){return this.ring.map(e=>({...e}))}
}
