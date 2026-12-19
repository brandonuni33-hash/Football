import {AnimationClip, Object3D, Quaternion} from 'three'
import {MathUtils} from 'three'

const bank={
 run:'STP • Course inclinée',runFree:'STP • Course libre',dribble:'STP • Conduite serrée',
 feint:'STP • Feinte droite puis gauche',shot:'Frappe',micro:'Micro',
 turnRight:'PivotD90',turnLeft:'PivotG90',burst:'Relance'
} as const
export type AstraMove=keyof typeof bank
export type AstraFrame={key:AstraMove,at:number,weight:number,mirror?:boolean;quick?:boolean;runBlend?:number;upperOnly?:boolean}
type Curve={times:ArrayLike<number>,values:ArrayLike<number>}
const name=(s:string)=>s.replace(/[^\p{L}\p{N}_]/gu,'')
const leftRight=(s:string)=>s.endsWith('L')?s.slice(0,-1)+'R':s.endsWith('R')?s.slice(0,-1)+'L':s
const cyclic=new Set<AstraMove>(['run','runFree','dribble','micro'])
const safe=/^(Spine|Chest|Thoracic|Lumbar|Neck|Head|Shoulder[LR]|Cap[LR]|UpperArm[LR]|Forearm[LR]|Hand[LR]|Toe[LR]|Tip[LR])$/

/** Exact baked authored rotations, sampled without an AnimationMixer writing joints
 * owned by the gameplay rig. Root, hips and contact chains remain driven by the Lab. */
export function astraPerformance(root:Object3D,clips:AnimationClip[],footwork=false){
 const moves=new Map<AstraMove,{curves:Map<string,Curve>,duration:number}>()
 for(const key of Object.keys(bank) as AstraMove[]){
  const clip=clips.find(c=>c.name===bank[key]);if(!clip)continue
  const curves=new Map<string,Curve>()
  for(const t of clip.tracks)if(t.name.endsWith('.quaternion')){
   const bone=name(t.name.slice(0,-11))
   if(safe.test(bone))curves.set(bone,{times:t.times,values:t.values})
  }
  if(curves.size)moves.set(key,{curves,duration:clip.duration})
 }
 const bones=new Map<string,{b:Object3D,rest:Quaternion,world:Quaternion,inv:Quaternion}>()
 const rootInverse=root.getWorldQuaternion(new Quaternion()).invert()
 root.traverse(b=>{
  const k=name(b.name)
  if(safe.test(k)&&b.type==='Bone'){
   const world=rootInverse.clone().multiply(b.getWorldQuaternion(new Quaternion()))
   bones.set(k,{b,rest:b.quaternion.clone(),world,inv:world.clone().invert()})
  }
 })
 // Blend from the last displayed local pose when a layer is interrupted.
 // Bind rotations still come from the physical rig each sample.
 const previous=new Map<Object3D,Quaternion>()
 if(footwork)for(const {b} of bones.values())previous.set(b,b.quaternion.clone())
 let live=false
 const a=new Quaternion(),b=new Quaternion()
 let current:AstraFrame|undefined,old:AstraFrame|undefined,transition=1
 function apply(frame:AstraFrame,w:number,moveKey=frame.key){
  const m=moves.get(moveKey);if(!m||w<.001)return
  const t=MathUtils.clamp(frame.at,0,1)*m.duration
  for(const [key,dest] of bones){
   if(frame.upperOnly&&/^(Toe|Tip)/.test(key))continue
   const srcKey=frame.mirror?leftRight(key):key
   const c=m.curves.get(srcKey), src=bones.get(srcKey)
   if(!c||!src)continue
   const sample=footwork&&cyclic.has(moveKey)
    ? MathUtils.lerp(c.times[0],c.times[c.times.length-1],t/m.duration):t
   let lo=0,hi=c.times.length-1
   while(hi-lo>1){const mid=(hi+lo)>>1;if(c.times[mid]<=sample)lo=mid;else hi=mid}
   const part=MathUtils.clamp((sample-c.times[lo])/Math.max(1e-6,c.times[hi]-c.times[lo]),0,1)
   a.fromArray(c.values,lo*4).slerp(b.fromArray(c.values,hi*4),part)
   if(frame.mirror){
    a.premultiply(b.copy(src.rest).invert()).premultiply(src.world).multiply(src.inv)
    a.set(a.x,-a.y,-a.z,a.w)
    a.premultiply(dest.inv).multiply(dest.world).premultiply(dest.rest)
   }
   // The authored arm swings and the football gait have opposite
   // amplitudes at sprint speed. Leave the contact-synchronised drive in
   // the base pose and keep the smaller authored counter-rotations.
   let amount=/^(Toe|Tip)/.test(key)?w*.53:w
   if(footwork&&cyclic.has(moveKey)){
    if(/^(UpperArm|Forearm|Hand)/.test(key))amount*=moveKey==='run'?.38:.66
    if(/^(Spine|Chest|Neck)/.test(key))amount*=.65
   }
   dest.b.quaternion.slerp(a,amount)
  }
 }
 function applyFrame(frame:AstraFrame,weight:number){
  const sprint=frame.runBlend??0, fastWeight=weight*sprint
  apply(frame,weight*(1-sprint)/Math.max(.001,1-fastWeight))
  if(fastWeight>.001)apply(frame,fastWeight,'run')
 }
 return {
  clips:[...moves.keys()],
  reset(){live=false;current=old=undefined;transition=1},
  apply(frame:AstraFrame|undefined,dt:number){
   if(frame?.key!==current?.key||frame?.mirror!==current?.mirror){
    old=current;transition=0
   }
   current=frame
   transition=Math.min(1,transition+dt/(frame?.quick?.034:.10))
   // Non-retargeted bones must return to the bind pose at the end of a layer.
   for(const [k,v] of bones)if(!/^(Spine|Chest|Neck|Head|UpperArm|Forearm|Hand)/.test(k))v.b.quaternion.copy(v.rest)
   if(old&&transition<1)applyFrame(old,old.weight*(1-transition))
   if(current)applyFrame(current,current.weight*transition)
   if(footwork){
    for(const [joint,last] of previous){
     if(live){
      const theta=last.angleTo(joint.quaternion)
      const rate=/^(Head|Neck)/.test(joint.name)?6.5:/^(Chest|Spine|Thoracic|Lumbar)/.test(joint.name)?9:15
      if(theta>dt*rate)joint.quaternion.slerp(last,1-dt*rate/theta)
     }
     last.copy(joint.quaternion)
    }
    live=true
   }
  }
 }
}
