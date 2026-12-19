import {AnimationClip,Bone,QuaternionKeyframeTrack,SkinnedMesh,type Object3D} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {engineContract,rigContract,readVerified} from './registry'
import type {Selection} from './registry'
const known=new Set(['STP • Course inclinée','STP • Course libre','STP • Conduite serrée','STP • Feinte droite puis gauche','Frappe','Micro','PivotD90','PivotG90','Relance'])
const safe=/^(Spine|Chest|Thoracic|Lumbar|Neck|Head|Shoulder[LR]|Cap[LR]|UpperArm[LR]|Forearm[LR]|Hand[LR]|Toe[LR]|Tip[LR])$/
const norm=(s:string)=>s.replace(/[^\p{L}\p{N}_]/gu,'')
const required=['Hips','Spine','Chest','Neck','Head',...['UpperArm','Forearm','Hand','Thigh','Shin','Foot','Knee','Twist','Toe'].flatMap(x=>[x+'L',x+'R'])]
export const mobileTriangleBudget=100000
function validateRig(scene:Object3D){
 let count=0,skins=0,soles=0
 const bones=new Map<string,Bone>()
 scene.traverse(n=>{
  if(n instanceof Bone){
   if(bones.has(norm(n.name)))throw Error('Os dupliqué : '+n.name)
   bones.set(norm(n.name),n)
  }
  if(n instanceof SkinnedMesh){
   skins++;if(/^2[456]/.test(n.name))soles++
   count+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3
  }
 })
 if(!skins||!soles||count>mobileTriangleBudget||required.some(k=>!bones.has(k)))throw Error('Rig, semelles ou budget mobile incompatibles')
 for(const side of ['L','R'])for(const k of ['Shin','Foot'])if((bones.get(k+side)!.position.length()||0)<.02)throw Error('Chaîne de jambe invalide')
 return bones
}
function embeddedGlb(bytes:ArrayBuffer){
 const h=new DataView(bytes)
 if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==bytes.byteLength||h.getUint32(16,true)!==0x4e4f534a)throw Error('Format GLB invalide')
 const n=h.getUint32(12,true)
 if(n>2000000||n+20>bytes.byteLength)throw Error('En-tête GLB invalide')
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)))
 if(meta.images?.some((i:{uri?:string})=>i.uri)||meta.buffers?.some((i:{uri?:string})=>i.uri))throw Error('Ressources externes interdites')
}
type Track={bone:string;times:number[];values:number[]}
type Clip={name:string;source?:string;duration:number;tracks:Track[]}
export function decodePack(bytes:ArrayBuffer,bones:Map<string,Bone>,selection:Selection){
 const raw=JSON.parse(new TextDecoder().decode(bytes)) as {format:number;engine:string;rig:string;actorSha:string;clips:Clip[]}
 if(raw.format!==1||raw.engine!==engineContract||raw.rig!==rigContract||raw.actorSha!==selection.actor.sha256||!Array.isArray(raw.clips)||!raw.clips.length||raw.clips.length>known.size)throw Error('Pack incompatible avec la pose de référence')
 const names=new Set<string>()
 return raw.clips.map(c=>{
  if(!known.has(c.name)||names.has(c.name)||!Number.isFinite(c.duration)||c.duration<=0||c.duration>20||!Array.isArray(c.tracks)||!c.tracks.length||c.tracks.length>36)throw Error('Clip incompatible')
  names.add(c.name)
  const used=new Set<string>()
  const tracks=c.tracks.map(t=>{
   const n=norm(t.bone),b=bones.get(n)
   if(!b||!safe.test(n)||used.has(n)||!Array.isArray(t.times)||!Array.isArray(t.values)||t.times.length<2||t.times.length>1200||t.values.length!==t.times.length*4)throw Error('Piste non autorisée')
   used.add(n)
   let previous=-Infinity
   for(let i=0;i<t.times.length;i++){
    const k=t.times[i]
    if(!Number.isFinite(k)||k<0||k<=previous||k>c.duration+.005)throw Error('Temps de clip invalide')
    previous=k
    const q=Math.hypot(t.values[i*4],t.values[i*4+1],t.values[i*4+2],t.values[i*4+3])
    if(!Number.isFinite(q)||Math.abs(q-1)>.02)throw Error('Quaternion invalide')
   }
   return new QuaternionKeyframeTrack(b.name+'.quaternion',t.times,t.values)
  })
  return new AnimationClip(c.name,c.duration,tracks)
 })
}
export async function loadPlayable(selection:Selection){
 const bytes=await readVerified(selection.actor.file,selection.actor.sha256,8_000_000)
 embeddedGlb(bytes)
 const result=await new GLTFLoader().parseAsync(bytes,'/')
 const bones=validateRig(result.scene)
 if(selection.pack){
  const clips=decodePack(await readVerified(selection.pack.file,selection.pack.sha256,1_400_000,selection.pack.published===true),bones,selection)
  // Publication may replace only a subset. Remaining clips stay pinned to the character revision.
  const replace=new Map(clips.map(c=>[c.name,c]))
  result.animations=result.animations.filter(c=>!replace.has(c.name)).concat(clips)
 }
 return result
}
