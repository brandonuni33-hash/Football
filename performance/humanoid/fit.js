import {bootMarkers} from './boots.js'
import * as T from 'three'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
export const standard={height:170,legs:100,arms:100,width:100,build:100}
export const small={height:158,legs:94,arms:95,width:92,build:93}
export const tall={height:190,legs:106,arms:105,width:109,build:108}
// Change the bind mesh and joint origins together. Keep all bind rotations.
export function fit(file,shape){
 const model=clone(file.scene), clips=file.animations.map(c=>c.clone())
 const {height,legs,arms,width,build}=shape
 const scale=height/170, leg=legs/100-1, arm=arms/100-1, wide=width/100-1, bulk=build/100-1
 const delta=.76*leg
 const warp=(p,upper=false)=>{
   const x=Math.abs(p.x), sign=Math.sign(p.x), y=p.y
   const shoulder=T.MathUtils.smoothstep(y,1.05,1.32)
   if(upper){
     const reach=Math.max(0,1.33-y)
     p.y+=delta+(.868-y)*delta/.832-arm*reach
     p.x+=sign*(wide*Math.min(x,.148)+arm*Math.max(0,x-.148)+bulk*(x-.148-.37*reach))
   }else{
     p.y+=leg*T.MathUtils.clamp(y-.108,0,.76)-delta*T.MathUtils.clamp((y-.868)/.832,0,1)
     const body=T.MathUtils.smoothstep(y,.16,.32)*(1-T.MathUtils.smoothstep(y,1.31,1.405))
     p.x+=sign*(wide*shoulder*Math.min(x,.148)+bulk*(x-.099*(1-T.MathUtils.smoothstep(y,.70,.9))))*body
   }
   p.z*=1+bulk*T.MathUtils.smoothstep(y,.15,.4)*(1-T.MathUtils.smoothstep(y,1.28,1.4))
   return p
 }
 const joints=[],soles=[],meshes=[],rests=new Map()
 model.updateMatrixWorld(true)
 model.traverse(o=>{
   if(o.isBone){joints.push(o);rests.set(o,o.getWorldPosition(new T.Vector3()))}
   if(o.isSkinnedMesh)meshes.push(o)
 })
 for(const b of joints){
   const dest=warp(rests.get(b).clone(),/Deltoid|Arm|Forearm|Hand|Twist|Thumb|Index|Middle|Ring|Little|Cap/.test(b.name))
   if(/^(Shin|Knee|Ankle|Foot|Toe)/.test(b.name)){
     const thigh=rests.get(model.getObjectByName('Thigh'+b.name.slice(-1)))
     const ankle=rests.get(model.getObjectByName('Foot'+b.name.slice(-1)))
     dest.copy(rests.get(b)).addScaledVector((b.name.startsWith('Toe')?ankle:rests.get(b)).clone().sub(thigh),leg)
     dest.y+=delta
   }
   const bind=b.position.clone()
   const shift=b.parent.worldToLocal(dest).sub(b.position)
   b.position.add(shift)
   for(const c of clips)for(const tr of c.tracks)if(tr.name===b.name+'.position'){
     for(let i=0;i<tr.values.length;i+=3){
       if(b.name==='Hips')for(let k=0;k<3;k++)tr.values[i+k]+=leg*(tr.values[i+k]-bind.getComponent(k))
       tr.values[i]+=shift.x
       tr.values[i+1]+=shift.y
       tr.values[i+2]+=shift.z
     }
   }
 }
 model.updateMatrixWorld(true)
 const v=new T.Vector3()
 for(const m of meshes){
   m.geometry=m.geometry.clone();m.material=m.material.clone();m.frustumCulled=false
   const pos=m.geometry.attributes.position
   const upper=/^(15|16|17)/.test(m.name)
   if(leg||arm||wide||bulk){
     const inv=m.matrixWorld.clone().invert()
     for(let i=0;i<pos.count;i++){
       v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld)
       warp(v,upper).applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z)
     }
     m.geometry.computeVertexNormals()
   }
   m.skeleton.boneInverses=[]
   m.skeleton.calculateInverses()
   if(m.name.startsWith('26'))soles.push(m)
 }
 const contacts=bootMarkers(meshes)
 const group=new T.Group();group.add(model);group.scale.setScalar(scale)
 const mixer=new T.AnimationMixer(model)
 let active
 function sample(name,time){
   if(active?.getClip().name!==name){
     mixer.stopAllAction()
     active=mixer.clipAction(clips.find(c=>c.name===name)).play()
     active.setLoop(T.LoopOnce,1);active.clampWhenFinished=true
   }
   group.position.y=0
   active.paused=false;active.enabled=true;active.time=time;mixer.update(0)
   group.updateMatrixWorld(true)
   const ys=soles.map(m=>{
     let y=Infinity
     for(let j=0;j<m.geometry.attributes.position.count;j++)
       y=Math.min(y,m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld).y)
     return y
   })
   const min=Math.min(...ys)
   // Keep the flight phases of the original running clips.
   const planted=['Equilibre','Flexion','Transfert','Micro','Dissociation','Deroule'].includes(name)
   const lift=planted?-min:Math.max(0,-min)
   group.position.y=lift;group.updateMatrixWorld(true)
   return {lift,heights:ys.map(y=>y+lift),raw:min}
 }
 return {contacts,group,model,joints,meshes,clips,sample,soles}
}
