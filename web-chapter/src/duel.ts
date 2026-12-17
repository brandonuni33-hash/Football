import {MathUtils} from 'three'
import {createActor} from './actors'
import type {Player,Match} from './sim'
type Ball=Match['ball']
export class Duel {
 actor=createActor(3)
 defender:Player
 result=''
 private history:{x:number,z:number}[]=[]
 private reach=0
 private cooldown=0
 private tx=0
 private tz=0
 constructor(p:Player){this.defender={...p,id:3,name:'Nassim',team:1}}
 reset(ball:Ball){
  this.history=[];this.reach=this.cooldown=0;this.result=''
  const d=this.defender
  Object.assign(d,{x:-5.2,z:0,fx:-1,fz:0,vx:0,vz:0})
  this.actor.root.position.set(d.x,0,0)
  this.actor.update(1/60,0,'idle',0,0,{player:d,ball,snap:true,quality:2})
 }
 tick(p:Player,b:Ball,bodyShift:number){
  const d=this.defender,dt=1/60
  // Perceive only the visible approach and the rolling ball, never the stick.
  this.history.push({x:b.x+.11*b.vx,z:.65*b.z+.35*p.z+.10*b.vz+.11*p.vz+MathUtils.clamp(bodyShift,-.18,.18)*1.2})
  const seen=this.history.length>8?this.history.shift()!:this.history[0]
  const dx=seen.x-d.x,dz=seen.z-d.z,r=Math.hypot(dx,dz)
  this.cooldown-=dt
  if(r<.98&&this.cooldown<=0){
   this.reach=.22;this.cooldown=.64
   this.tx=dx/Math.max(.05,r);this.tz=dz/Math.max(.05,r)
  }
  const pressing=this.reach>0
  const factor=pressing?2.75:this.cooldown>.2?.45:3.35
  const wantX=pressing?this.tx*factor:MathUtils.clamp((seen.x+1.22-d.x)*2.1,-1.2,2.1)
  const wantZ=pressing?this.tz*factor:dz*4.4
  const scale=Math.min(1,factor/Math.max(.01,Math.hypot(wantX,wantZ)))
  const ax=wantX*scale-d.vx,az=wantZ*scale-d.vz
  const gain=Math.min(1,dt*12/Math.max(.01,Math.hypot(ax,az)))
  d.vx+=ax*gain;d.vz+=az*gain;d.x+=dt*d.vx;d.z+=dt*d.vz
  const sep=Math.max(.001,Math.hypot(p.x-d.x,p.z-d.z))
  if(sep<.51){
   p.x+=(p.x-d.x)*(.51-sep)/sep;p.z+=(p.z-d.z)*(.51-sep)/sep
  }
  if(r>.01){d.fx=dx/r;d.fz=dz/r}
  this.actor.root.position.set(d.x,0,d.z)
  this.actor.update(dt,Math.hypot(d.vx,d.vz),pressing?'tackle':'run',0,.22-this.reach,{player:d,ball:b,snap:false,quality:2})
  this.reach=Math.max(0,this.reach-dt)
  const nearBoot=this.actor.feet.some(f=>Math.hypot(f.x-b.x,f.z-b.z,f.y-b.y)<.235)
  if(nearBoot||Math.hypot(d.x-b.x,d.z-b.z)<.26)this.result='Ballon intercepté'
  else if(p.x>d.x+.8&&b.x>d.x+.6&&Math.hypot(p.x-b.x,p.z-b.z)<.86)this.result='Défenseur éliminé'
  else if(Math.hypot(p.x-b.x,p.z-b.z)>1.65)this.result='Ballon perdu'
 }
}
