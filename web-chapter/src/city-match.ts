import {chooseCityReceiver,leadCityReceiver} from './city-receiver'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {MATCH_DURATION,type Player} from './sim'
import {X,Z,scale,tick as dt} from './physics'
import {RULES,TEAM} from './lab/constants.js'
import {createMatchState} from './lab/matchState.js'
import {resolvePlayerCollisions} from './lab/playerCollisions.js'
import {buildTeamPlan} from './lab/teamBrain.js'
import {chooseCarrierIntent,carrierMoveIntent,evaluateTackle} from './lab/utilityAI.js'
import {createActor} from './actors'
import {LimbColliders} from './limb-colliders'
import {bootSurface,BALL_RADIUS as r,type Side,type ContactTarget,type Surface} from './contact-target'
import {padContact,worldSurface} from './contact-foundation'
import {shortCarryExit,strikeVelocity,type GripBall} from './ball-actions'
import {crossedLine} from './city-rules'
import {poseBuffer} from './pose-buffer'
import {CityPressAssist} from './city-press-assist'
import {CityHud} from './city-hud'
import {keeperActor} from './city-keeper-actor'
const {clamp}=T.MathUtils
const names=['Yanis','Kemi','Rudhi','Nassim','Ilyes','Sofiane']
const team=(i:number)=>i<3?0:1
const unit=(x:number,z:number)=>{const d=Math.hypot(x,z)||1;return {x:x/d,z:z/d}}
type SideState=ReturnType<typeof createMatchState>
type Strike='pass'|'laces'|'carry'|'trap'|'tackle'
type Phase='ready'|'playing'|'break'|'pause'|'end'
function newStats(){return {distance:0,contacts:0,passes:0,shots:0,steals:0,controls:0}}
function makePartner(i:number,scene:T.Scene,world:R.World,poses:ReturnType<typeof poseBuffer>[],shadow:T.Mesh){
 const actor=createActor(i,{footwork:true})
 const limbs=new LimbColliders(world,actor.root)
 const shade=shadow.clone()
 scene.add(actor.root,shade)
 poses.push(poseBuffer(actor.root))
 const feet=['left_foot','right_foot'].map(n=>actor.root.getObjectByName(n)!)
 return {i,actor,limbs,feet,shade,active:true,x:0,z:0,dx:1,dz:0,run:0,seek:false,press:false,target:-1,
  order:'carry' as Strike,action:'carry' as Strike,ct:undefined as ContactTarget|undefined,age:0,wait:0,rest:0,misses:0}
}
type Partner=ReturnType<typeof makePartner>
export class CityMatch {
 readonly players:Player[]
 readonly bots:Partner[]=[]
 readonly hud:CityHud
 readonly keepers:ReturnType<typeof keeperActor>[]
 private saveNoticeUntil=0
 keeperContactThisStep=false
 private tactical:Omit<SideState,'ball'>&{ball:Omit<SideState['ball'],'ownerId'>&{ownerId:string|null}}=createMatchState({aiLevel:75})
 private status:Phase='ready'
 private elapsed=0
 private breakLeft=0
 private score=[0,0]
 private last=0
 private lastTeam=0
 private changeAt=0
 private lastTouchAt=0
 private noTouch=0
 private decision=0
 private served=0
 private receivers=-1
 private until=0
 private targetedByHuman=false
 private spot={x:0,z:0}
 private stats=names.map(newStats)
 private restarts=0
 private calls=0
 private readonly pressAssist=new CityPressAssist()
 private contacts=0
 private passOrders=0
 private highError=0
 private pad=new T.Vector3()
 private norm=new T.Vector3()
 private off=new T.Vector3()
 private ring:T.Mesh
 private receiveRing:T.Mesh
 owner=0
 attacking=true
 get stationary(){return this.status==='ready'||this.status==='pause'||this.status==='end'}
 get allyHasBall(){return this.owner===1||this.owner===2}
 get rival(){return this.owner>=3?this.players[this.owner]:undefined}
 get available(){return this.noTouch===0&&(this.owner===0||this.owner<0)}
 constructor(human:Player,scene:T.Scene,world:R.World,poses:ReturnType<typeof poseBuffer>[],shadow:T.Mesh,
  private ball:GripBall,private body:R.RigidBody,private collider:R.Collider,private reset:()=>void,clearInput:()=>void){
  human.name='Yanis'
  this.players=[human,...names.slice(1).map((name,k)=>({...human,id:k+1,name,team:team(k+1)} as Player))]
  this.tactical.goalkeepers.length=0
  for(let i=1;i<6;i++)this.bots.push(makePartner(i,scene,world,poses,shadow))
  this.keepers=[keeperActor(0,scene,poses,shadow),keeperActor(1,scene,poses,shadow)]
  // The sky shader samples three noise octaves. Let opaque scenery fill
  // depth first, so covered pixels can be discarded before shading.
  const sky=scene.getObjectByName('Fin de journée')
  if(sky)sky.renderOrder=100
  this.ring=new T.Mesh(new T.RingGeometry(.48,.52,48),new T.MeshBasicMaterial({color:0xc9ff56,depthWrite:false}))
  this.ring.rotation.x=-Math.PI*.5;scene.add(this.ring)
  this.receiveRing=new T.Mesh(this.ring.geometry,new T.MeshBasicMaterial({color:0x65c5ff,depthWrite:false}))
  this.receiveRing.rotation.x=-Math.PI*.5;this.receiveRing.visible=false;scene.add(this.receiveRing)
  this.hud=new CityHud(()=>{
   clearInput()
   if(this.status==='end'){
    this.score=[0,0];this.elapsed=this.restarts=this.calls=this.contacts=this.highError=this.passOrders=0
    this.stats=names.map(newStats);this.keepers.forEach(k=>k.reset(this.ball,true));this.restart(0,0,0);this.reset()
   }
   this.status='playing';this.hud.live()
  },()=>{
   if(this.status!=='playing')return
   clearInput();this.status='pause';this.hud.overlay('Pause','Reprendre',this.score)
  })
 }
 private restart(side:number,x:number,z:number){
  this.spot={x,z};this.served=side?3:0
 }
 spawn(){
  const {x,z}=this.spot,dir=this.served?-1:1,flip=z>0?-1:1
  this.last=this.owner=this.served;this.lastTeam=team(this.served);this.attacking=this.lastTeam===0;this.changeAt=this.lastTouchAt=this.elapsed
  this.saveNoticeUntil=0;this.pressAssist.reset()
  this.receivers=-1;this.targetedByHuman=false;this.noTouch=this.decision=0;this.tactical.players[0].callRemaining=0
  for(const p of this.players){
   const same=p.team===team(this.owner),i=p.id%3,s=same?dir:-dir
   const fx=same&&!i&&x*dir>14?-dir:s
   p.x=clamp(same&&!i?x-fx*.415:x*.56+s*(same?-4:i?-8:-5.85),-14.98,14.98)
   p.z=clamp(same&&!i?z-.04:z*.4+(i===1?-3.65:i===2?3.65:0)*flip,-7.55,7.55)
   p.fx=fx;p.fz=p.vx=p.vz=0;p.hasBall=p.id===this.owner
  }
  this.body.setTranslation({x,y:r+.001,z},true)
  const b={...this.ball,x,z,y:r+.001,vx:0,vy:0,vz:0}
  for(const keeper of this.keepers)keeper.reset(b)
  for(const bot of this.bots){
   const p=this.players[bot.i]
   bot.wait=bot.age=bot.misses=0;bot.rest=team(bot.i)===team(this.owner)?0:1.04;bot.ct=undefined;bot.actor.root.position.set(p.x,0,p.z)
   bot.actor.update(dt,0,'idle',0,0,{player:p,ball:b,snap:true,restartCycle:true,quality:2,training:true})
   bot.actor.root.updateMatrixWorld(true)
   bot.active=Math.hypot(p.x-x,p.z-z)<2.8
   bot.limbs.setEnabled(bot.active)
   if(bot.active)bot.limbs.reset()
  }
  this.hud.update(this.score,MATCH_DURATION-this.elapsed,this.attacking,this.owner===0)
 }
 ready(){
  if(this.status==='break'){
   this.breakLeft-=dt
   if(this.breakLeft<=0){
    if(Math.max(...this.score)>=RULES.scoreToWin||this.elapsed>=MATCH_DURATION)this.finish()
    else{this.status='playing';this.restarts++;this.reset();this.hud.live()}
   }
   return false
  }
  return this.status==='playing'
 }
 private finish(){
  this.status='end'
  this.hud.overlay(this.score[0]===this.score[1]?'Match nul':this.score[0]>this.score[1]?'Victoire':'Défaite','Rejouer',this.score)
 }
 afterPhysics(previous:T.Vector3){
  this.keeperContactThisStep=false
  this.elapsed+=dt
  this.noTouch=Math.max(0,this.noTouch-1)
  if(this.saveNoticeUntil&&this.elapsed>=this.saveNoticeUntil){
   this.hud.clearNotice();this.saveNoticeUntil=0
  }
  const b=this.ball
  const out=crossedLine(previous,b,this.lastTeam)
  if(out){
   const goal=out.kind==='goal'
   if(goal)this.score[out.team]++
   this.restart(goal?1-out.team:out.team,out.x,out.z)
   this.status='break';this.breakLeft=goal?1.6:.85
   this.hud.notice(({goal:'BUT',corner:'Corner',touch:'Touche',clearance:'Sortie de but'})[out.kind],out.team)
   this.hud.update(this.score,MATCH_DURATION-this.elapsed,this.attacking,this.owner===0)
   return false
  }
  if(this.elapsed>=MATCH_DURATION-1e-8){this.finish();return false}
  for(const k of this.keepers){
   const defending=k.team!==this.lastTeam
   const gapToCarrier=this.players[this.owner]
   const shootable=this.owner<0||!gapToCarrier||Math.hypot(gapToCarrier.x-b.x,gapToCarrier.z-b.z)>.66
   const out=k.update(previous,b,dt,defending&&shootable,!!gapToCarrier&&gapToCarrier.team!==k.team)
   if(!out)continue
   const m=this.body.mass()
   this.body.applyImpulse({x:m*(out.x-b.vx),y:m*(out.y-b.vy),z:m*(out.z-b.vz)},true)
   const v=this.body.linvel()
   b.vx=v.x;b.vy=v.y;b.vz=v.z
   this.last=-1;this.lastTeam=k.team;this.lastTouchAt=this.changeAt=this.elapsed
   this.keeperContactThisStep=true
   this.owner=-1;this.receivers=-1;this.targetedByHuman=false;this.noTouch=2;this.decision=0;this.contacts++
   this.attacking=k.team===0
   this.hud.notice('Arrêt',k.team);this.saveNoticeUntil=this.elapsed+1.05
  }
  const p=this.players[this.owner]
  // The last touch determines the *team* during a loose-ball scramble.
  // An individual claim expires if another body cuts off the next step.
  const gap=p?Math.hypot(p.x-b.x,p.z-b.z):0
  const speed=Math.hypot(b.vx,b.vz)
  const blocked=p&&this.elapsed-this.lastTouchAt>.24&&speed<1.6&&gap>.49&&
   this.players.some(q=>q!==p&&Math.hypot(q.x-b.x,q.z-b.z)<gap-.12)
  const contested=p&&speed<.6&&this.elapsed-this.lastTouchAt>.85&&this.players.some(q=>
   q.team!==p.team&&Math.hypot(q.x-b.x,q.z-b.z)<.62)
  if(p&&(blocked||contested||b.y>.31||gap>1.14||speed>Math.hypot(p.vx,p.vz)+3.6)){
   this.owner=-1;this.decision=0
  }
  const h=this.tactical.players[0];h.callRemaining=Math.max(0,h.callRemaining-dt)
  return true
 }
 call(){
  if(!this.allyHasBall||this.status!=='playing'||this.tactical.players[0].callRemaining>.9)return false
  this.tactical.players[0].callRemaining=1.2;this.calls++;this.decision=0;return true
 }
 private get aimedReceiver(){
  return this.targetedByHuman&&this.owner===-1&&this.status==='playing'&&this.elapsed<this.until?this.receivers:-1
 }
 passTarget(x:number,z:number,explicit=false){
  const id=chooseCityReceiver(this.ball,[this.players[1],this.players[2]],{x,z},explicit)
  return this.passLead(id)
 }
 passLead(id:number){
  return id===1||id===2?leadCityReceiver(this.ball,this.players[id]):undefined
 }
 aim(shot:boolean,x:number,z:number){
  const b=this.ball
  if(shot)return unit(16-b.x,clamp(-b.z*.18,-1.55,1.55)-b.z)
  return this.passTarget(x,z)??unit(x,z)
 }
 private touch(i:number,action:Strike,target=-1){
  const s=this.stats[i],kick=action==='pass'||action==='laces'
  this.lastTouchAt=this.elapsed
  this.contacts++;s.contacts++
  if(action==='trap')s.controls++
  if(action==='pass')s.passes++
  if(action==='laces')s.shots++
  if(team(i)!==this.lastTeam){
   s.steals++
   if(this.last>0)this.bots[this.last-1].rest=1.02
  }
  if(i!==this.owner){this.changeAt=this.elapsed;this.decision=0}
  this.owner=kick?-1:i;this.last=i;this.lastTeam=team(i);this.attacking=this.lastTeam===0
  this.receivers=action==='pass'?target:-1
  this.targetedByHuman=!i&&action==='pass'&&target>0
  this.until=this.elapsed+(this.targetedByHuman?1.8:1.4)
  this.noTouch=kick?5:2
  if(!i||team(i)===1)this.tactical.players[0].callRemaining=0
 }
 /** Replay fixtures use the same release and possession path as a shot. */
 replayShot(side:0|1){this.touch(side?3:0,'laces')}
 humanTouch(strike?:string,tackle=false,target=-1){
  this.touch(0,strike?strike.startsWith('pass')||strike==='cross'?'pass':'laces':tackle?'tackle':'carry',target)
 }
 private mirror(){
  const state=this.tactical,b=this.ball
  state.elapsed=this.elapsed;state.possessionChangedAt=this.changeAt
  state.ball.x=b.x/scale+500;state.ball.y=b.z/scale+270;state.ball.ownerId=state.players[this.owner]?.id??null
  for(const p of this.players){
   const m=state.players[p.id]
   m.x=500+p.x/scale;m.y=270+p.z/scale;m.vx=p.vx/scale;m.vy=p.vz/scale
   m.facingX=p.fx;m.facingY=p.fz;m.hasBall=p.hasBall=this.owner===p.id
  }
 }
 // Reuse the six original tactical slots. These mirrors never write a ball transform.
 private think(){
  this.mirror()
  const b=this.ball,state=this.tactical
  const plans=[buildTeamPlan(state,TEAM.HOME),buildTeamPlan(state,TEAM.AWAY)]
  const chase=[-1,-1],cost=[Infinity,Infinity]
  if(this.owner===-1){
   for(const bot of this.bots){
    const p=this.players[bot.i],s=p.team
    const d=Math.hypot(p.x-b.x-b.vx*.25,p.z-b.z-b.vz*.25)-(this.receivers===p.id&&this.elapsed<this.until?1.5:0)
    if(d<cost[s]){chase[s]=bot.i;cost[s]=d}
   }
   const h=this.players[0]
   if(Math.hypot(h.x-b.x,h.z-b.z)<Math.min(1.05,cost[0]))chase[0]=0
  }
  if(this.aimedReceiver>0)chase[0]=this.aimedReceiver
  // Cover the central lane if the human is assigned to press but too far
  // from the ball. Never move or turn Yanis to satisfy the tactical plan.
  const h=this.players[0]
  const needsCover=plans[0].assignments.get(state.players[0].id)==='press'&&Math.hypot(h.x-b.x,h.z-b.z)>4
  const gap=(i:number)=>Math.hypot(this.players[i].x-b.x,this.players[i].z-b.z)
  const deputy=needsCover?(gap(1)<gap(2)?1:2):-1
  for(const bot of this.bots){
   const i=bot.i,p=this.players[i],m=state.players[i],plan=plans[p.team],dir=p.team?-1:1
   const target=plan.targets.get(m.id)
   const role=plan.assignments.get(m.id)
   const delegated=p.team===0&&this.pressAssist.player>=0, covering=i===this.pressAssist.player
   bot.press=!delegated&&(role==='press'||i===deputy)&&bot.rest<=0&&this.elapsed-this.changeAt>.68
   bot.seek=bot.press||covering||i===this.owner||chase[p.team]===i
   bot.x=target?X(target.x):b.x*.66-dir*(i%3===1?3.7:1.6)
   bot.z=target?Z(target.y):b.z*.47+(i%3===1?-3.9:i%3===2?3.9:0)
   if(role==='cover'&&i!==deputy&&this.owner>=0&&b.x*dir<-3.5){
    bot.x=.35*b.x-dir*9.5;bot.z=b.z*.32
   }
   if(bot.rest>0&&this.owner>=0){
    bot.x=b.x-dir*(i%3?4.7:3.4);bot.z=b.z+(i%3===0?0:i%2?-1:1)*2.65
   }
   bot.order='carry';bot.target=-1;bot.run=covering?3.25:bot.press?3.65:bot.seek?4.42:3.56
   bot.dx=dir;bot.dz=clamp(-b.z*.29,-1.3,1.3)
   if(this.owner===i){
    const choice=chooseCarrierIntent(state,m)
    const intent=carrierMoveIntent(state,m,choice)
    const go=unit(intent.moveX,intent.moveY)
    bot.dx=go.x;bot.dz=go.z;bot.run=3.12
    if(Math.abs(b.z)>5.5)bot.dz=-Math.sign(b.z)*.74
    const distance=Math.hypot(dir*16-b.x,b.z)
    if(distance<5.6||choice.type==='shoot'&&distance<11.5){
     bot.order='laces';bot.dx=dir*16-b.x
     const keeperZ=this.keepers[1-p.team].brain.z
     const open=-Math.sign(Math.abs(keeperZ)>.16?keeperZ:b.z||dir)
     const aim=distance<9?open*(1.17+.37*clamp((8-distance)/6,0,1)):open*.92
     bot.dz=aim-b.z
    }else if(choice.type==='pass'&&choice.targetId){
     const n=state.players.findIndex(t=>t.id===choice.targetId),v=this.players[n]
     if(v&&Math.hypot(v.x-b.x,v.z-b.z)<11.4){
      bot.order='pass';bot.target=n;bot.dx=v.x-b.x+v.vx*.24;bot.dz=v.z-b.z+v.vz*.24
      this.passOrders++
     }
    }
   }else if(bot.press&&this.owner!==-1){
    const tackle=evaluateTackle(state,m,state.players[this.owner],.74)
    if(tackle.shouldTackle||tackle.gap<29)bot.order='tackle'
   }else if(bot.seek)bot.order='trap'
  }
 }
 private move(bot:Partner){
  const p=this.players[bot.i],b=this.ball,dist=Math.hypot(p.x-b.x,p.z-b.z)
  let x=bot.x,z=bot.z
  bot.rest=Math.max(0,bot.rest-dt)
  const close=bot.seek&&dist<1.6
  if(bot.seek){
   let dir=unit(bot.dx,bot.dz)
   const from=unit(b.x-p.x,b.z-p.z)
   if(bot.i!==this.owner)dir=from
   const retreat=(bot.misses%3)*.028
   const offset=(bot.misses%2===0?1:-1)*.117
   const ahead=Math.min(.33,Math.max(0,dist-.48)*.18)
   const gap=bot.i===this.pressAssist.player?1.15:bot.press?.39:.315+retreat
   x=b.x+b.vx*ahead-dir.x*gap-dir.z*offset;z=b.z+b.vz*ahead-dir.z*gap+dir.x*offset
  }
  if(close&&dist<.95&&bot.i===this.owner&&this.elapsed-this.lastTouchAt>.5){
   // Take a lateral step around a blocked shooting lane. No ball impulse.
   const nx=b.x-p.x,nz=b.z-p.z,inv=1/Math.max(.05,dist)
   if(dist>.55||nx*bot.dx+nz*bot.dz<0){
    const s=(bot.dx*nz-bot.dz*nx>0?1:-1)
    x=b.x+.38*inv*nz*s;z=b.z-.38*inv*nx*s
   }
  }
  const dx=clamp(x,-15.58,15.58)-p.x,dz=clamp(z,-7.71,7.71)-p.z
  const d=Math.hypot(dx,dz)||.001,v=Math.min(bot.run,d*(bot.seek?7.2:3.5))
  const ax=dx/d*v-p.vx,az=dz/d*v-p.vz,k=Math.min(1,dt*14/(Math.hypot(ax,az)||1))
  p.vx+=k*ax;p.vz+=k*az
  p.x+=dt*p.vx;p.z+=dt*p.vz
  const toward=unit(b.x-p.x,b.z-p.z)
  const intended=unit(bot.dx,bot.dz)
  const forward=toward.x*intended.x+toward.z*intended.z
  const f=close&&bot.i===this.owner&&forward>.62?intended:close||v<.35?toward:unit(p.vx,p.vz)
  if(f.x||f.z){p.fx=f.x;p.fz=f.z}
  this.stats[p.id].distance+=dt*Math.hypot(p.vx,p.vz)
 }
 step(teamPress=false){
  if(this.pressAssist.update(teamPress,this.owner,this.elapsed,()=>{
   const foe=this.players[this.owner]
   let nearest=-1,range=6.5
   for(let i=1;i<=2;i++){
    const p=this.players[i],distance=Math.hypot(p.x-foe.x,p.z-foe.z)
    if(this.bots[i-1].rest<=0&&distance<range){nearest=i;range=distance}
   }
   return nearest
  }))this.decision=0
  if(this.decision--<=0){this.think();this.decision=5}
  for(const bot of this.bots)this.move(bot)
  this.mirror()
  if(resolvePlayerCollisions(this.tactical)){
   for(const p of this.players){
    const m=this.tactical.players[p.id]
    if(!('bodyContactId' in m) || !m.bodyContactId)continue
    p.x=X(m.x);p.z=Z(m.y);p.vx=m.vx*scale;p.vz=m.vy*scale
   }
  }
  this.stats[0].distance+=dt*Math.hypot(this.players[0].vx,this.players[0].vz)
  let hit=false
  for(const bot of this.bots)if(this.animate(bot))hit=true
  return hit
 }
 private animate(bot:Partner){
  const {actor,i,limbs}=bot,p=this.players[i],b=this.ball,v=Math.hypot(p.vx,p.vz)
  const dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz)
  const yaw=actor.root.rotation.y,rx=Math.cos(yaw),rz=-Math.sin(yaw),lat=dx*rx+dz*rz
  bot.wait=Math.max(0,bot.wait-dt)
  const reach=d<.59&&b.y<.219&&dz*rx-dx*rz>.05&&Math.abs(lat)<.39
  const allowed=bot.rest<=0&&(this.owner===i||this.owner<0&&d<.58||bot.press&&bot.order==='tackle'&&team(this.owner)!==p.team)
  // A ball shielded on the far side must first be set up with a short
  // touch. Never propel it through the planted leg to satisfy a shot.
  const backwards=(dx*bot.dx+dz*bot.dz)<-.08*d*Math.hypot(bot.dx,bot.dz)
  const actionGoal=i===this.owner?backwards?'trap':bot.order:this.owner<0?'trap':'tackle'
  if(!reach||!allowed||bot.wait>0||bot.ct&&bot.action!==actionGoal){bot.ct=undefined;bot.age=0}
  else if(!bot.ct){
   const action=actionGoal
   const side:Side=lat>.028?1:-1
   const surface:Surface=action==='laces'||action==='tackle'?'laces':action==='carry'&&Math.abs(lat)>.065&&side*(bot.dx*rx+bot.dz*rz)>-.08?'outside':'inside'
   bot.action=action
   bot.ct={side,surface,x:b.x,y:b.y,z:b.z,yaw:bootSurface(side,surface).yaw,weight:0,pivot:false,cut:0}
  }
  const ct=bot.ct
  if(ct){
   bot.age+=dt;ct.weight=Math.min(1,bot.age/(bot.action==='trap'?.034:.064))
   ct.x=b.x;ct.y=b.y;ct.z=b.z
  }
  const action=ct?bot.action==='laces'?'shoot':bot.action==='pass'?'pass':bot.action==='tackle'?'tackle':'control':v>.12?'run':'idle'
  actor.root.position.set(p.x,0,p.z)
  actor.update(dt,v,action,0,bot.age,{player:p,ball:b,snap:false,training:true,quality:2,contact:ct})
  // Only the ball collides with these six shapes. Keep over a metre of
  // clearance outside leg reach plus a full step of relative travel.
  // Body contacts and the entire gait continue at every distance.
  const near=d<2.1+(bot.active?.65:0)+dt*(v+Math.hypot(b.vx,b.vz))
  if(near!==bot.active){
   bot.active=near;limbs.setEnabled(near)
   if(near)limbs.reset()
  }
  if(!near)return false
  actor.root.updateMatrixWorld(true)
  let hit=false
  if(ct&&ct.weight>.90&&!this.noTouch&&bot.age<.28){
   worldSurface(bot.feet[ct.side===1?0:1],ct.side,ct.surface,this.pad,this.norm)
   this.off.set(b.x,b.y,b.z).sub(this.pad)
   const {valid,error}=padContact(this.off,this.norm)
   if(valid){
    const take=unit(bot.dx,bot.dz)
    if(backwards){
     const sign=(take.x*dz-take.z*dx)>=0?1:-1
     take.x=sign*dz/d;take.z=-sign*dx/d
    }
    const kick=bot.action==='pass'||bot.action==='laces'
    let out
    if(bot.action==='pass'||bot.action==='laces')out=strikeVelocity(bot.action,take.x,take.z,ct.side,v)
    else{
     const trap=bot.action==='trap',run=trap?.70:bot.action==='tackle'?1.7:Math.max(1.7,Math.min(3.2,v+.72))
     const e=shortCarryExit({dirX:take.x,dirZ:take.z,dx,dz,playerSpeed:run,desiredSpeed:run,assist:.44,
      strongSide:ct.side,lateral:lat,rightX:rx,rightZ:rz,power:1.12,distance:1.06})
     out={...e,y:.02}
    }
    const mass=this.body.mass()
    this.body.applyImpulse({x:mass*(out.x-b.vx),y:mass*(out.y-b.vy),z:mass*(out.z-b.vz)},true)
    this.touch(i,bot.action,bot.target);this.highError=Math.max(error,this.highError)
    bot.wait=kick?.34:bot.action==='trap'?.072:.16;bot.misses=0;hit=true
   }
  }
  if(bot.age>=.28){bot.wait=.08;bot.misses++}
  limbs.publish(true,false,true,d<1?this.collider:undefined)
  return hit
 }
 draw(x:number,z:number){
  this.ring.position.set(x,.023,z)
  for(const a of this.bots)a.shade.position.set(a.actor.root.position.x,.006,a.actor.root.position.z)
  const receiver=this.players[this.aimedReceiver]
  this.receiveRing.visible=!!receiver
  if(receiver)this.receiveRing.position.set(receiver.x,.027,receiver.z)
  this.hud.update(this.score,MATCH_DURATION-this.elapsed,this.attacking,this.owner===0,receiver?.name)
  this.hud.map(this.players,this.ball,this.keepers,this.pressAssist.player,this.aimedReceiver)
 }
 snapshot(){return {phase:this.status,elapsed:this.elapsed,score:this.score.slice(),owner:this.owner,attacking:this.attacking,receiver:this.aimedReceiver,
  keepers:this.keepers.map(k=>k.snapshot()),restarts:this.restarts,pressing:this.pressAssist.player,calls:this.calls,orders:this.passOrders,contacts:this.contacts,error:this.highError,players:this.players.map((p,i)=>({
    name:p.name,x:p.x,z:p.z,...this.stats[i]}))}}
}
