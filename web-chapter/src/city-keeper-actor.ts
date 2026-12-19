import * as T from 'three'
import {createActor} from './actors'
import {poseBuffer} from './pose-buffer'
import {CityKeeper,bodyBlock,parry,sweptGlove,threat,type End,type Vec,type Flight} from './city-keeper'
import type {Player} from './sim'

const gloveGeo=new T.SphereGeometry(1,8,6)
const gloveMat=new T.MeshStandardMaterial({color:0xf4f7ff,roughness:.7})
const tmpA=new T.Vector3(),tmpB=new T.Vector3(),tmpQ=new T.Quaternion(),aimQ=new T.Quaternion()
function aim(bone:T.Object3D,child:T.Object3D,target:T.Vector3,alpha:number){
 const parent=bone.parent!
 parent.worldToLocal(tmpA.copy(target))
 tmpA.sub(bone.position).normalize()
 if(tmpA.lengthSq()<.5)return
 tmpB.copy(child.position).normalize().applyQuaternion(bone.quaternion)
 tmpQ.setFromUnitVectors(tmpB,tmpA)
 aimQ.copy(bone.quaternion).premultiply(tmpQ)
 bone.quaternion.slerp(aimQ,alpha)
 bone.updateWorldMatrix(false,true)
}

export function keeperActor(team:0|1,scene:T.Scene,poses:ReturnType<typeof poseBuffer>[],shadow:T.Mesh){
 const end:End=team?1:-1, brain=new CityKeeper(end),actor=createActor(team+6,{footwork:true})
 const shade=shadow.clone()
 scene.add(actor.root,shade)
 const buffer=poseBuffer(actor.root)
 poses.push(buffer)
 const player:Player={id:6+team,name:team?'Gardien rouge':'Gardien bleu',team,x:0,z:0,vx:0,vz:0,fx:-end,fz:0,keeper:true,action:'idle',actionTime:0,hasBall:false,calling:false}
 const handTarget=new T.Vector3(),elbow=new T.Vector3(),shoulder=new T.Vector3()
 const handData=['left','right'].map(name=>{
  const upper=actor.root.getObjectByName(name+'_upper_arm')!,lower=actor.root.getObjectByName(name+'_lower_arm')!,hand=actor.root.getObjectByName(name+'_hand')!
  const glove=new T.Mesh(gloveGeo,gloveMat)
  glove.position.y=-.065;glove.scale.set(.067,.098,.053);hand.add(glove)
  return {upper,lower,hand,glove,prev:new T.Vector3(),now:new T.Vector3()}
 })
 const frame={player,ball:{x:0,y:0,z:0,vx:0,vy:0,vz:0},snap:false,training:true,quality:0,noCarry:true,keeperStance:.8}
 let saves=0,gloveSaves=0,poseAge=0
 function pose(b:Flight,seconds:number,reset=false){
  const {x,z,vx,vz,reach,target}=brain
  player.x=x;player.z=z;player.vx=vx;player.vz=vz
  const fz=T.MathUtils.clamp((b.z-z)/Math.max(2,Math.abs(b.x-x)),-.62,.62)
  player.fz=fz;player.fx=-end*Math.sqrt(1-fz*fz)
  actor.root.position.set(x,0,z)
  frame.ball=b;frame.snap=reset
  frame.keeperStance=.72+.25*reach
  actor.update(seconds,Math.hypot(vx,vz),'idle',0,0,frame)
  actor.root.updateMatrixWorld(true)
  for(const [index,h] of handData.entries()){
   const side=(index===0?-1:1)*end
   const activeSide=(target.z-z)*side>=-.04
   const move=reach*(activeSide?1:.53)
   handTarget.set(x-end*(.355+move*.10),T.MathUtils.lerp(.83,target.y,move),
    T.MathUtils.lerp(z+side*.37,target.z+side*.055,move))
   h.upper.getWorldPosition(shoulder)
   elbow.copy(shoulder).lerp(handTarget,.56)
   elbow.z+=side*(.10-.055*move)
   elbow.y-=.14-.09*move
   aim(h.upper,h.lower,elbow,.96)
   aim(h.lower,h.hand,handTarget,.97)
   if(!reset)h.prev.copy(h.now)
   h.glove.getWorldPosition(h.now)
   if(reset)h.prev.copy(h.now)
  }
  shade.position.set(x,.023,z)
 }
 return {team,brain,player,reset(b:Flight,clearStats=false){
  brain.reset();poseAge=0;if(clearStats)saves=gloveSaves=0
  pose(b,1/60,true);buffer.save()
 },update(a:Vec,b:Flight,dt:number,eligible:boolean,opponentCarry:boolean){
  const oldX=brain.x,oldZ=brain.z
  brain.step(b,dt);poseAge+=dt
  const close=Math.abs(b.x-brain.x)<5
  if(close||poseAge>=1/20-.001){buffer.save();pose(b,poseAge);poseAge=0}
  if(brain.recovery>0||b.x*end>=16)return
  const shot=eligible&&threat({...b,x:a.x,y:a.y,z:a.z},end)
  // Stop a dribble driven into the keeper's legs, without stretching
  // a 'save' volume over the whole mouth or stealing a static ball.
  const atBoots=(eligible||opponentCarry)&&b.y<.29&&b.vx*end>.24&&
   Math.abs(b.x-brain.x)<.52&&Math.abs(b.z-brain.z)<.35
  if(!shot&&!atBoots)return
  const block=bodyBlock(a,b,brain.x,brain.z,end,oldX,oldZ)
  const left=shot?sweptGlove(a,b,handData[0].prev,handData[0].now):undefined
  const right=shot?sweptGlove(a,b,handData[1].prev,handData[1].now):undefined
  const hand=Math.min(left??Infinity,right??Infinity)
  if(block===undefined&&!Number.isFinite(hand))return
  const glove=hand<(block??Infinity)
  saves++;if(glove)gloveSaves++
  brain.recovery=.48
  return parry(b,brain,glove)
 },snapshot(){return {team,x:brain.x,z:brain.z,reach:brain.reach,saves,gloveSaves}}}
}
