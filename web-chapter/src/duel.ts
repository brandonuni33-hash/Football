import {MathUtils} from 'three'
import {createActor} from './actors'
import type {Player,Match} from './sim'
type Ball=Match['ball']
const {clamp}=MathUtils
export class Duel {
 actor=createActor(3)
 defender:Player
 result=''
 carrying=false
 steals=0
 recoveries=0
 beaten=0
 lock=0
 private passed=false
 private history:{x:number,z:number}[]=[]
 private reach=0
 private cooldown=0
 private tx=0
 private tz=0
 private carryDelay=0
 private goal=-1
 constructor(p:Player){this.defender={...p,id:3,name:'Nassim',team:1}}
 reset(ball:Ball){
  this.history=[];this.reach=this.cooldown=this.carryDelay=this.lock=0;this.result=''
  this.carrying=this.passed=false;this.goal=-1;this.steals=this.recoveries=this.beaten=0
  const d=this.defender
  Object.assign(d,{x:-5.2,z:0,fx:-1,fz:0,vx:0,vz:0})
  this.actor.root.position.set(d.x,0,0)
  this.actor.update(1/60,0,'idle',0,0,{player:d,ball,snap:true,quality:2})
 }
 reclaim(){
  if(!this.carrying)return
  this.carrying=false;this.lock=.46;this.recoveries++;this.result='Ballon repris'
  this.cooldown=.34;this.reach=0;this.passed=false
 }
 tick(p:Player,b:Ball,bodyShift:number,shield:boolean){
  const d=this.defender,dt=1/60
  const px=b.x-p.x,pz=b.z-p.z,playerGap=Math.hypot(px,pz)
  const bx=b.x-d.x,bz=b.z-d.z,gap=Math.hypot(bx,bz)
  const blocked=shield&&playerGap<.72&&px*(d.x-p.x)+pz*(d.z-p.z)<0
  this.history.push({x:b.x+.13*b.vx,z:.7*b.z+.3*p.z+.12*b.vz+.10*p.vz+clamp(bodyShift,-.18,.18)})
  const seen=this.history.length>7?this.history.shift()!:this.history[0]
  const dx=seen.x-d.x,dz=seen.z-d.z,r=Math.hypot(dx,dz)
  this.cooldown-=dt;this.lock=Math.max(0,this.lock-dt);this.carryDelay-=dt
  const chase=playerGap>.95||p.x>d.x-.1||this.passed
  if(!this.carrying&&!blocked&&r<1.01&&this.cooldown<=0){
   this.reach=.2;this.cooldown=.56
   this.tx=dx/Math.max(.05,r);this.tz=dz/Math.max(.05,r)
  }
  const pressing=this.reach>0&&!this.carrying
  let factor=pressing?3:this.cooldown>.21?.78:chase?4.95:3.85
  let wantX=pressing?this.tx*factor:chase?dx*4:clamp((seen.x+1.12-d.x)*2.35,-1.55,2.4)
  let wantZ=pressing?this.tz*factor:dz*4.8
  if(blocked&&!this.carrying){
   const flank=d.z>=p.z?1:-1
   wantZ+=flank*1.35;wantX=dx*1.55
  }
  if(this.carrying){
   if(b.x*this.goal>13.8)this.goal*=-1
   factor=3.45;wantX=bx*6+b.vx*.6;wantZ=bz*6+b.vz*.6
  }
  const scale=Math.min(1,factor/Math.max(.01,Math.hypot(wantX,wantZ)))
  const ax=wantX*scale-d.vx,az=wantZ*scale-d.vz
  const gain=Math.min(1,dt*13/Math.max(.01,Math.hypot(ax,az)))
  d.vx+=ax*gain;d.vz+=az*gain;d.x+=dt*d.vx;d.z+=dt*d.vz
  const sep=Math.max(.001,Math.hypot(p.x-d.x,p.z-d.z))
  const overlap=(blocked?.59:.51)-sep
  if(overlap>0){
   const share=blocked?.21:.5,ox=(p.x-d.x)*overlap/sep,oz=(p.z-d.z)*overlap/sep
   p.x+=ox*share;p.z+=oz*share;d.x-=ox*(1-share);d.z-=oz*(1-share)
  }
  for(const a of [p,d]){a.x=clamp(a.x,-15.55,15.55);a.z=clamp(a.z,-7.72,7.72)}
  if(gap>.02){d.fx=bx/gap;d.fz=bz/gap}
  this.actor.root.position.set(d.x,0,d.z)
  this.actor.update(dt,Math.hypot(d.vx,d.vz),this.carrying?'dribble':pressing?'tackle':'run',0,.2-this.reach,{player:d,ball:b,snap:false,quality:2})
  this.reach=Math.max(0,this.reach-dt)
  const nearBoot=this.actor.feet.some(f=>Math.hypot(f.x-b.x,f.z-b.z,f.y-b.y)<.235)
  const steal=!this.carrying&&!this.lock&&(nearBoot||gap<.27)
  if(steal){
   this.steals++;this.carrying=true;this.passed=false;this.lock=.42;this.reach=0
   this.result='Ballon intercepté';this.carryDelay=0
  }else if(!this.carrying){
   if(p.x<d.x-.45)this.passed=false
   if(!this.passed&&p.x>d.x+.8&&b.x>d.x+.6&&playerGap<.86){
    this.passed=true;this.beaten++;this.result='Défenseur éliminé'
   }
  }
  if(this.carrying&&this.carryDelay<=0&&(steal||gap<.43)){
   this.carryDelay=.25
   const evade=Math.abs(p.x-d.x)<2.2?(p.z>=d.z?-1:1):0
   const side=clamp(-b.z*.32+evade*1.15,-1.7,1.7)
   return {x:this.goal*(steal?2.45:3.86),z:side}
  }
 }
}
