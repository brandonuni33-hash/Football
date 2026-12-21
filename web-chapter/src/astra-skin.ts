import type {Mark,Isolation} from './lab-profiler'
import {Group, Object3D, Quaternion, SkinnedMesh, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {astraPerformance,type AstraFrame} from './astra-performance'
import {BALL_RADIUS} from './contact-target'
import type {Actor} from './actors'

// Uses the rig/bind asset and binding basis from performance/retarget.js,
// Astra commit 537e39b. Source rig remains authoritative for football contact.
export async function loadAstraSkin(humanoid=false,latest=false){
 const loader=new GLTFLoader(),base=import.meta.env.BASE_URL+'actors/'
 const gltf=await loader.loadAsync(base+(latest?'yanis-astra05.glb':humanoid?'yanis-humanoid-v1.glb':'astra-v1.glb'))
 return gltf
}

function mergeCompatible(scene:Group){
 const collections=new Map<string,SkinnedMesh[]>()
 scene.traverse(o=>{
  if(!(o instanceof SkinnedMesh)||Array.isArray(o.material)||o.geometry.groups.length>1)return
  const attr=Object.keys(o.geometry.attributes).sort()
  const key=[o.parent?.id,o.material.id,Number(!!o.geometry.index),o.bindMatrix.elements.join(','),
   o.matrix.elements.join(','),o.skeleton.bones.map(b=>b.id).join(','),...attr.map(k=>[k,o.geometry.attributes[k].itemSize,o.geometry.attributes[k].normalized,o.geometry.attributes[k].array.constructor.name].join(':'))].join('|')
  const bucket=collections.get(key)
  if(bucket)bucket.push(o)
  else collections.set(key,[o])
 })
 for(const bucket of collections.values()){
  if(bucket.length<2)continue
  const first=bucket[0], merged=mergeGeometries(bucket.map(m=>m.geometry))
  if(!merged)continue
  first.geometry=merged
  for(const other of bucket.slice(1))other.removeFromParent()
 }
}

const zAxis=new Vector3(0,0,1)
export function bindAstra(actor:Actor,base:Awaited<ReturnType<typeof loadAstraSkin>>,humanoid=false,latest=false,lean=false){
 const root=actor.root,source=root.children[0],wrap=new Group()
 const scene=clone(base.scene) as Group;wrap.name=humanoid?'STP-Humanoid-V1-Yanis':'STP-Astra-V1'
 // Keep the decorative rig outside the physics root. The collision solver
 // must not traverse/update Astra's meshes on every fixed simulation tick.
 wrap.add(scene);root.parent!.add(wrap);root.updateMatrixWorld(true);wrap.updateMatrixWorld(true)
 const map:Record<string,string>={hips:'Hips',spine:'Spine',chest:'Chest',neck:'Neck',head:'Head'}
 for(const s of ['left','right'])for(const [a,b] of Object.entries({upper_arm:'UpperArm',lower_arm:'Forearm',
  hand:'Hand',upper_leg:'Thigh',lower_leg:'Shin',foot:'Foot'}))map[s+'_'+a]=b+(s==='left'?'L':'R')
 const links=Object.entries(map).map(([name,target])=>{
  const a=source.getObjectByName(name),b=scene.getObjectByName(target)
  if(!a||!b||!b.parent)throw new Error('Os Astra manquant : '+target)
  const basis=b.parent.getWorldQuaternion(new Quaternion()),rest=b.quaternion.clone()
  return {a,b,left:basis.clone().invert(),right:basis.multiply(rest),key:name}
 })
 const src=links[0].a,dst=links[0].b,baseHip=dst.position.clone(),ref=src.position.clone()
 const v=new Vector3(),q=new Quaternion()
 const soles=['L','R'].map(side=>{
  const foot=scene.getObjectByName('Foot'+side)!
  const inv=foot.matrixWorld.clone().invert(),points:Vector3[]=[]
  scene.traverse(o=>{
   if(!(o instanceof SkinnedMesh)||!/^2[456]/.test(o.name))return
   for(let i=0;i<o.geometry.attributes.position.count;i++){
    const p=o.getVertexPosition(i,new Vector3()).applyMatrix4(o.matrixWorld)
    if((p.x>0)===(side==='L'))points.push(p.applyMatrix4(inv))
   }
  })
  const extremes=new Set<Vector3>()
  for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
   const axis=new Vector3(x,y,z)
   if(points.length&&axis.lengthSq())extremes.add(points.reduce((a,b)=>a.dot(axis)>b.dot(axis)?a:b))
  }
  // A sparse sample of the actual shoe mesh is only read at an impact.
  // Extremes alone are good for floor clearance but miss the boot's sides.
  const cells=new Map<string,Vector3>()
  for(const p of points){
   const key=Math.floor(p.x/.022)+':'+Math.floor(p.y/.019)+':'+Math.floor(p.z/.022)
   if(!cells.has(key))cells.set(key,p)
  }
  return {foot,points:extremes,touchPoints:[...cells.values()]}
 })
 const legs=['left','right'].map((side,i)=>{
  const t=side==='left'?'L':'R'
  const thigh=scene.getObjectByName('Thigh'+t)!,shin=scene.getObjectByName('Shin'+t)!,foot=soles[i].foot
  return {thigh,shin,foot,srcFoot:source.getObjectByName(side+'_foot')!,srcShin:source.getObjectByName(side+'_lower_leg')!,
   a:shin.position.length(),b:foot.position.length()}
 })
 const closePoint=new Vector3(),escape=new Vector3(),samplePoint=new Vector3()
 function nearestShoe(i:number,ball:Vector3){
  const {foot,touchPoints}=soles[i]
  let best=Infinity
  foot.updateWorldMatrix(true,false)
  for(const p of touchPoints){
   const d=samplePoint.copy(p).applyMatrix4(foot.matrixWorld).distanceToSquared(ball)
   if(d<best){best=d;closePoint.copy(samplePoint)}
  }
  return Math.sqrt(best)
 }
 const shownArms=['left_upper_arm','right_upper_arm'].map(key=>links.find(l=>l.key===key)!.b)
 // Astra's Humanoid bridge (31864d2): the corrective bones are applied
 // after transferring and solving the physical rig. No Studio clips run
 // on these same bones. Toe and finger joints keep their reference pose.
 const compensation=humanoid?['L','R'].map(side=>{
  const get=(name:string)=>scene.getObjectByName(name+side)
  const shin=get('Shin'),hand=get('Hand'),knee=get('Knee'),twist=get('Twist')
  if(!shin||!hand||!knee||!twist||!get('Toe'))throw Error('Yanis: rig STP Humanoid V1 incomplet')
  return {shin,hand,knee,twist,shinInv:shin.quaternion.clone().invert(),
   handInv:hand.quaternion.clone().invert(),k0:knee.quaternion.clone(),t0:twist.quaternion.clone()}
 }):[]
 const adjust=new Quaternion(),offsetQ=new Quaternion()
 const armAdjust=[-.16,.16].map(x=>new Quaternion().setFromAxisAngle(zAxis,x))
 scene.updateMatrixWorld(true)
 mergeCompatible(scene)
 source.traverse(o=>{if(o instanceof SkinnedMesh)o.visible=false})
 scene.traverse(o=>{if(o instanceof SkinnedMesh)o.frustumCulled=false})
 const performance=latest?astraPerformance(scene,base.animations):undefined
 const shoeBind=legs.map(l=>new Vector3(0,0,1).applyQuaternion(l.foot.getWorldQuaternion(new Quaternion()).invert()))
 const hips=new Vector3(),knee=new Vector3(),goal=new Vector3(),axis=new Vector3(),pole=new Vector3(),targetKnee=new Vector3(),restFoot=new Quaternion()
 const baseWorld=new Quaternion(),rotate=new Quaternion(),inv=new Quaternion(),old=new Vector3(),dir=new Vector3(),actual=new Vector3()
 function orient(o:Object3D,a:Vector3,b:Vector3){
  if(a.lengthSq()<1e-8||b.lengthSq()<1e-8)return
  o.getWorldQuaternion(baseWorld)
  rotate.setFromUnitVectors(a.normalize(),b.normalize()).multiply(baseWorld)
  o.parent!.getWorldQuaternion(inv).invert()
  o.quaternion.copy(inv).multiply(rotate).normalize()
 }
 function fitLeg(l:(typeof legs)[number],goal:Vector3,away?:Vector3){
   l.thigh.getWorldPosition(hips);l.shin.getWorldPosition(knee)
   axis.subVectors(goal,hips)
   const n=axis.length()
   if(n<.09)return
   axis.multiplyScalar(1/n)
   const d=Math.min(n,l.a+l.b-.003),a=(l.a*l.a-l.b*l.b+d*d)/(2*d)
   const h=Math.sqrt(Math.max(0,l.a*l.a-a*a))
   l.srcShin.getWorldPosition(pole).sub(hips);pole.addScaledVector(axis,-pole.dot(axis))
   if(pole.lengthSq()<1e-5){pole.set(0,0,1).applyQuaternion(root.quaternion);pole.addScaledVector(axis,-pole.dot(axis))}
   if(away){pole.addScaledVector(away,.095);pole.addScaledVector(axis,-pole.dot(axis))}
   pole.normalize();targetKnee.copy(hips).addScaledVector(axis,a).addScaledVector(pole,h)
   l.foot.getWorldQuaternion(restFoot)
   orient(l.thigh,old.subVectors(knee,hips),dir.subVectors(targetKnee,hips))
   l.foot.getWorldPosition(actual)
   orient(l.shin,old.subVectors(actual,targetKnee),dir.subVectors(goal,targetKnee))
   l.foot.parent!.getWorldQuaternion(inv).invert()
   l.foot.quaternion.copy(inv).multiply(restFoot).normalize()
 }
 // Guard the visible calf too: the render rig and Rapier rig have
 // different limb lengths. Compare the ball to a tapered ankle/knee
 // segment, only in close proximity, with bounded local IK corrections.
 const calfA=new Vector3(),calfB=new Vector3(),calfAxis=new Vector3()
 const releaseFeet=legs.map(()=>({point:new Vector3(),valid:false}))
 const originalGoal=new Vector3(),triedThigh=new Quaternion(),triedShin=new Quaternion(),triedFoot=new Quaternion()
 const strideDelta=new Vector3()
 const calfPoint=new Vector3(),calfPush=new Vector3(),calfStart=new Vector3()
 function calfClearance(l:(typeof legs)[number],ball:Vector3){
  l.foot.getWorldPosition(calfA);l.shin.getWorldPosition(calfB)
  calfAxis.subVectors(calfB,calfA)
  const t=Math.max(.04,Math.min(.96,calfPoint.subVectors(ball,calfA).dot(calfAxis)/Math.max(.0001,calfAxis.lengthSq())))
  calfPoint.copy(calfA).addScaledVector(calfAxis,t)
  calfPush.subVectors(calfPoint,ball)
  return calfPush.length()-BALL_RADIUS-(.030+.014*Math.sin(t*Math.PI*.85))
 }
 return {root:wrap,clips:performance?.clips??[],reset:()=>{performance?.reset();for(const f of releaseFeet)f.valid=false},update(frame?:AstraFrame,dt=0,ball?:Vector3,measure?:Mark,mode:Isolation='normal',impactSide?:1|-1,impactWeight=0,continuousLeather=true,locomotion?:{ik:boolean;floor:boolean},solidCalf=false,releaseStride=false,preparingSide?:1|-1,prepareFor=0,renderSupport:0|1|-1=0){
  const retargetAt=measure?.start()??-1
  wrap.position.copy(root.position);wrap.quaternion.copy(root.quaternion);wrap.scale.copy(root.scale)
  // World-space IK below updates only the chains it reads. Do not
  // traverse every bone with the stale pose before retargeting.
  if(lean)wrap.updateWorldMatrix(true,false);else wrap.updateMatrixWorld(true)
  dst.position.copy(baseHip).add(v.subVectors(src.position,ref))
  for(const {a,b,left,right,key} of links){
   q.copy(a.quaternion)
   if(key.endsWith('upper_arm'))q.multiply(armAdjust[key.startsWith('left')?0:1])
   b.quaternion.copy(left).multiply(q).multiply(right).normalize()
  }
  measure?.end('retarget',retargetAt)
  const ikAt=measure?.start()??-1
  // Bring the visible ankle to the physical Lab ankle. Preserve the target's
  // native thigh/shin lengths and boot rotation, even in a short held pivot.
  if(mode!=='no-ik'&&locomotion?.ik!==false)for(let i=0;i<legs.length;i++){
   const l=legs[i],release=releaseFeet[i],side=i===0?1:-1
   l.srcFoot.getWorldPosition(goal)
   if(releaseStride&&dt>0){
    // Leave ordinary steps untouched. Only soften implausible frame-to-frame
    // displacements from switching between procedural targets. Reacquire
    // the contact trajectory in time for the verified boot impact.
    const committed=preparingSide===side?Math.min(1,prepareFor/.083):0
    const contact=impactSide===side&&impactWeight>0
    if(release.valid&&!contact&&renderSupport!==side){
     const dtBound=Math.max(.006,Math.min(dt,.034))
     const speed=4.4+5.0*committed
     strideDelta.copy(goal).sub(release.point)
     const distance=strideDelta.length()
     const limit=Math.max(speed*dtBound,distance-.140*(1-.62*committed))
     if(distance>limit){
      originalGoal.copy(goal)
      triedThigh.copy(l.thigh.quaternion);triedShin.copy(l.shin.quaternion);triedFoot.copy(l.foot.quaternion)
      goal.copy(release.point).addScaledVector(strideDelta,limit/distance)
      fitLeg(l,goal)
      // Moving visually through the ball to catch up with the contact
      // skeleton is worse than showing the original safe pose.
      if(ball&&wrap.position.distanceToSquared(ball)<.53&&
       (nearestShoe(i,ball)<.1165||calfClearance(l,ball)<-.002)){
       l.thigh.quaternion.copy(triedThigh);l.shin.quaternion.copy(triedShin);l.foot.quaternion.copy(triedFoot)
       goal.copy(originalGoal)
      }else{
       release.point.copy(goal)
       continue
      }
     }
    }
    release.point.copy(goal)
    release.valid=true
   }else if(dt>0)release.valid=false
   fitLeg(l,goal)
  }
  for(const c of compensation){
   adjust.multiplyQuaternions(c.shinInv,c.shin.quaternion)
   c.knee.quaternion.copy(c.k0).multiply(offsetQ.identity().slerp(adjust,.5))
   adjust.multiplyQuaternions(c.handInv,c.hand.quaternion)
   adjust.set(0,adjust.y,0,adjust.w).normalize()
   c.twist.quaternion.copy(c.t0).multiply(offsetQ.identity().slerp(adjust,.55))
  }
  measure?.end('ik',ikAt)
  const animAt=measure?.start()??-1
  if(dt>0&&mode!=='no-anim')performance?.apply(frame,dt)
  measure?.end('astraAnimation',animAt)
  const solesAt=measure?.start()??-1
  if(mode==='no-soles'||locomotion?.floor===false)return
  let floor=.002
  for(const {foot,points} of soles){
   foot.updateWorldMatrix(true,false)
   const m=foot.matrixWorld.elements
   for(const p of points)floor=Math.min(floor,p.x*m[1]+p.y*m[5]+p.z*m[9]+m[13])
  }
  dst.position.y+=Math.min(.034,.002-floor)
  // The retargeted leather has a slightly different envelope from the
  // simulation boot. Correct visibly buried studs, not the ball or physics.
  if(mode!=='no-ik'&&ball&&ball.y<.31&&wrap.position.distanceToSquared(ball)<.68){
   for(let i=0;i<legs.length;i++){
    const l=legs[i],shoe=soles[i]
    for(let iter=0;iter<2;iter++){
     l.foot.getWorldPosition(goal)
     if(goal.distanceToSquared(ball)>.127)break
     let min2=.112*.112
     for(const p of shoe.points){
      const d=samplePoint.copy(p).applyMatrix4(l.foot.matrixWorld).distanceToSquared(ball)
      if(d<min2){min2=d;closePoint.copy(samplePoint)}
     }
     if(min2>=.112*.112)break
     const min=Math.sqrt(min2)
     escape.copy(closePoint).sub(ball)
     if(escape.y<0)escape.y=0
     if(escape.lengthSq()<.000039)escape.copy(goal).sub(ball).setY(0)
     escape.normalize()
     goal.addScaledVector(escape,Math.min(.020,(.114-min)*1.12))
     fitLeg(l,goal)
    }
   }
  }
  // The retargeted ankle can be aligned while the leather still misses
  // the proxy. At a verified touch only, close that visible gap with the
  // swinging leg. The stance leg, collider and ball are never moved.
  if(mode!=='no-ik'&&ball&&impactSide&&impactWeight>0&&ball.y<.34&&wrap.position.distanceToSquared(ball)<.58){
   const index=impactSide===1?0:1,l=legs[index]
   const distance=nearestShoe(index,ball),error=distance-.1165
   if(Number.isFinite(error)&&Math.abs(error)>.002&&distance<.197&&distance>.062){
    escape.copy(ball).sub(closePoint).multiplyScalar(Math.max(-.030,Math.min(.048,error))*impactWeight/distance)
    escape.y=Math.max(-.024,Math.min(.028,escape.y))
    l.foot.getWorldPosition(goal).add(escape)
    fitLeg(l,goal)
   }
  }
  // The old extreme points miss the side walls of the leather between
  // deliberate touches. Test both shoes around a nearby rolling ball.
  if(continuousLeather&&mode!=='no-ik'&&ball&&ball.y<.30&&wrap.position.distanceToSquared(ball)<.53){
   for(let index=0;index<legs.length;index++){
    const l=legs[index]
    for(let pass=0;pass<3;pass++){
     l.foot.getWorldPosition(goal)
     if(goal.distanceToSquared(ball)>.153)break
     const nearest=nearestShoe(index,ball)
     if(nearest>=.1165||nearest<.025)break
     escape.copy(closePoint).sub(ball)
     if(escape.y<0)escape.y=0
     if(escape.lengthSq()<.000039)escape.copy(goal).sub(ball).setY(0)
     if(escape.lengthSq()<.000039)break
     goal.addScaledVector(escape.normalize(),Math.min(.030,(.1175-nearest)*1.24))
     fitLeg(l,goal)
    }
   }
  }
  if(solidCalf&&mode!=='no-ik'&&ball&&ball.y<.78&&wrap.position.distanceToSquared(ball)<.69){
   const airborne=ball.y>.22
   for(const l of legs){
    l.foot.getWorldPosition(calfStart)
    for(let i=0;i<(airborne?5:3);i++){
     const depth=-calfClearance(l,ball)
     if(depth<.003||calfPush.lengthSq()<1e-8)break
     calfPush.y=Math.max(0,calfPush.y)
     if(calfPush.lengthSq()<1e-8)break
     calfPush.normalize()
     l.foot.getWorldPosition(goal).addScaledVector(calfPush,Math.min(airborne?.048:.026,depth*(airborne?1.12:.84)))
     goal.sub(calfStart).clampLength(0,airborne?.125:.065).add(calfStart)
     fitLeg(l,goal,calfPush)
    }
   }
  }
  measure?.end('astraShoe',solesAt)
 },legDepth(ball:Vector3){return Math.max(0,...legs.map(l=>-calfClearance(l,ball)))},shoeSeparation(ball:Vector3){
  let bound=Infinity
  for(const {foot,points} of soles){
   foot.updateWorldMatrix(true,false)
   for(const p of points)bound=Math.min(bound,v.copy(p).applyMatrix4(foot.matrixWorld).distanceTo(ball)-.115)
  }
  return bound
 },touchPoint(ball:Vector3,side:1|-1,out:Vector3){nearestShoe(side===1?0:1,ball);return out.copy(closePoint)},touchGap(ball:Vector3,side:1|-1){return nearestShoe(side===1?0:1,ball)-.115},ankleGap(){
  return legs.map(l=>l.foot.getWorldPosition(v).distanceTo(l.srcFoot.getWorldPosition(goal)))
 },anklePositions(){
  return legs.map(l=>l.foot.getWorldPosition(v).toArray())
 },footHeadings(){
  return legs.map((l,i)=>{
   l.foot.getWorldQuaternion(q)
   v.copy(shoeBind[i]).applyQuaternion(q)
   return Math.atan2(v.x,v.z)
  })
 },kneePositions(){
  return legs.map(l=>l.shin.getWorldPosition(v).toArray())
 },shoulderPositions(){
  return shownArms.map(a=>a.getWorldPosition(v).toArray())
 }}
}
