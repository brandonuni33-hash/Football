import {BALL_RADIUS as R} from './contact-target'

export type Vec={x:number;y:number;z:number}
export type Flight=Vec&{vx:number;vy:number;vz:number}
export type End=-1|1
export const GOAL_LINE=16, POST=2.23, BAR=2
export const REACTION=.115
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v))
const stepTo=(v:number,n:number,s:number)=>v+clamp(n-v,-s,s)
const heightAt=(b:Flight,t:number)=>Math.max(R,b.y+b.vy*t-4.9*t*t)

/** Uses the observed ball flight, not the shooter's input or intended target. */
export function threat(b:Flight,end:End,plane=end*GOAL_LINE){
 const speed=b.vx*end
 if(speed<1.85||b.x*end<5||b.x*end>=GOAL_LINE)return
 const t=(plane-b.x)/b.vx, line=(end*GOAL_LINE-b.x)/b.vx
 if(t<-.04||line<0||line>.85)return
 const z=b.z+b.vz*line,h=heightAt(b,line)
 if(Math.abs(z)>POST-R+.025||h>BAR-R+.025)return
 return {x:plane,y:heightAt(b,Math.max(0,t)),z:b.z+b.vz*Math.max(0,t),t}
}
export class CityKeeper {
 x=0;z=0;vx=0;vz=0
 readyAge=0;recovery=0;reach=0
 target:Vec
 constructor(readonly end:End){this.target={x:0,y:.8,z:0};this.reset()}
 reset(){
  this.x=this.end*15.16;this.z=this.vx=this.vz=this.readyAge=this.recovery=this.reach=0
  this.target.x=this.x-this.end*.35;this.target.y=.83;this.target.z=0
 }
 step(b:Flight,dt:number){
  const e=this.end
  this.recovery=Math.max(0,this.recovery-dt)
  const flight=threat(b,e,this.x-e*.30)
  this.readyAge=flight?Math.min(.4,this.readyAge+dt):0
  const reacting=!!flight&&this.readyAge>=REACTION&&this.recovery===0
  const close=clamp((e*b.x-5)/10,0,1)
  const normalZ=clamp(b.z*(.14+.27*close),-1.11,1.11)
  const depth=flight||this.recovery>0?e*this.x:15.12-close*.67
  const wantedZ=reacting?clamp(flight.z,-1.69,1.69):normalZ
  const a=reacting?17:11
  this.vx=stepTo(this.vx,clamp((e*depth-this.x)*5,-2.15,2.15),dt*a)
  this.vz=stepTo(this.vz,clamp((wantedZ-this.z)*(reacting?8:4.7),-4.05,4.05),dt*a)
  this.x=clamp(this.x+this.vx*dt,Math.min(e*14.35,e*15.42),Math.max(e*14.35,e*15.42))
  this.z=clamp(this.z+this.vz*dt,-1.69,1.69)
  const t=this.target
  t.x=this.x-e*.35
  // Follow through briefly instead of snapping both arms back at impact.
  if(this.recovery<=.35){
   t.y=stepTo(t.y,reacting?clamp(flight.y,.31,1.83):.83,dt*(reacting?7:3.3))
   t.z=stepTo(t.z,reacting?clamp(flight.z,this.z-.93,this.z+.93):this.z,dt*(reacting?8:4.5))
  }
  this.reach=stepTo(this.reach,reacting||this.recovery>.30?1:0,dt*(reacting?15:6))
 }
}

/** First entry of a moving ball into the sphere of a moving glove. */
export function sweptGlove(a:Vec,b:Vec,before:Vec,after:Vec,radius=.123+R):number|undefined{
 const x=a.x-before.x,y=a.y-before.y,z=a.z-before.z
 const dx=b.x-a.x-after.x+before.x,dy=b.y-a.y-after.y+before.y,dz=b.z-a.z-after.z+before.z
 const c=x*x+y*y+z*z-radius*radius
 const dot=x*dx+y*dy+z*dz,k=dx*dx+dy*dy+dz*dz
 if(c<=0)return dot<0?0:undefined
 const disc=dot*dot-k*c
 if(dot>=0||disc<0||k<1e-10)return
 const t=(-dot-Math.sqrt(disc))/k
 if(t>=0&&t<=1)return t
}

/** A planted keeper can block straight shots with the body even before reacting. */
export function bodyBlock(a:Vec,b:Vec,x:number,z:number,end:End,oldX=x,oldZ=z){
 const d=(b.x-a.x-x+oldX)*end
 if(d<=0)return
 const t=((oldX-a.x)*end-.21-R)/d
 if(t<0||t>1)return
 const y=a.y+(b.y-a.y)*t,l=a.z+(b.z-a.z)*t-(oldZ+(z-oldZ)*t)
 if(y<R*.80||y>1.49+R)return
 const half=y>1.3?.185:y<.55?.26:.245
 if(Math.abs(l)<=half+R*.78)return t
}

/** Parry out towards the open side, never a catch/teleport or forced possession. */
export function parry(b:Flight,keeper:CityKeeper,glove:boolean){
 const e=keeper.end,d=b.z-keeper.z
 const side=Math.abs(d)>.10?Math.sign(d):Math.sign(b.vz||keeper.vz||e)
 const pace=Math.hypot(b.vx,b.vz)
 return {x:-e*clamp(pace*(glove?.37:.43),2.1,7.0),y:clamp(.65+pace*.041, .72,1.55),
  z:side*clamp(pace*(glove?.36:.27),1.25,5.25)}
}
