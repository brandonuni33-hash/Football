import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import {kneeTarget,glbName} from './math.js'
import {studyPose,supportStatus,studyClips} from './step-study.js'
const $=s=>document.getElementById(s)
const ui={};for(const k of ['clip','left','right','view','speed','play','prev','next','seek','bones','joints','overlay','trace','wire','support','retarget','dir'])ui[k]=$(k)
const colors={A:0xffe6cb,B:0x9fe5ff,C:0x73dfa2,D:0xffa87d,E:0x79d9ff,F:0xb1f37f}
const config={A:'A · Yanis',B:'B · Rig actuel',C:'C · Mannequin / rig actuel',D:'D · Mannequin / genoux test',E:'E · Pose resserrée',F:'F · Appuis et poussée'}
const key=(n,s)=>glbName(n+'.'+s)
const sampleHz=60
const asset=f=>{const u=new URL('../anatomy/'+f,location.href),share=new URLSearchParams(location.search).get('_vercel_share');if(share)u.searchParams.set('_vercel_share',share);return u}
async function init(){
 const loader=new GLTFLoader()
 const manifest=await fetch(asset('packs.json')).then(async r=>r.ok&&r.headers.get('content-type')?.includes('json')?await r.json():null).catch(()=>null)
 const load=async file=>{
  const pieces=manifest?.[file]
  if(!pieces||!window.DecompressionStream)return loader.loadAsync(asset(file).href)
  const buffers=await Promise.all(pieces.map(async part=>{
   const r=await fetch(asset(part));if(!r.ok)throw Error('Paquet GLB incomplet : '+file)
   return r.arrayBuffer()
  }))
  const decoded=await new Response(new Blob(buffers).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return loader.parseAsync(decoded,'')
 }
 const [data,A,C,D]=await Promise.all([fetch(asset('anatomy.json')).then(r=>{if(!r.ok)throw Error('Mesures absentes');return r.json()}),...['yanis-anatomy','mannequin-c','mannequin-d'].map(k=>load(k+'.glb'))])
 const r=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
 r.setClearColor(0x182632);r.setScissorTest(true);r.outputColorSpace=T.SRGBColorSpace
 const cam=new T.OrthographicCamera()
 const vec=()=>new T.Vector3(),vec1=vec(),vx=vec(),vy=vec(),vz=vec(),vh=vec(),vk=vec(),va=vec()
 const q1=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion()
 const names=Object.keys(data.restC).map(glbName)
 const jointNames=['Hips','Spine','Chest','Neck','Head',...['L','R'].flatMap(s=>['Thigh','Shin','Foot','Toe','UpperArm','Forearm','Hand'].map(n=>key(n,s)))]
 const guideNames=['Hips',key('Shin','L'),key('Shin','R'),key('Toe','L'),key('Toe','R')]
 function figure(glb,id){
  const scene=new T.Scene(),wrap=new T.Group(),model=clone(glb.scene),bones={},rest={},mesh=[]
  wrap.add(model);scene.add(wrap)
  model.traverse(o=>{
   if(o.isBone){bones[o.name]=o;rest[o.name]={q:o.quaternion.clone(),p:o.position.clone(),inverse:o.quaternion.clone().invert()}}
   if(o.isMesh){
    const index=parseInt(o.name),palette=['A','E','F'].includes(id)?([1,15,21].includes(index)?0xc38660:index<=9?0x35252a:index>=24?0x344452:0x548278):0x99a6ae
    o.material=new T.MeshStandardMaterial({color:palette,roughness:.88});mesh.push(o)
   }
  })
  const helper=new T.SkeletonHelper(model);helper.material.depthTest=false;helper.material.transparent=true;helper.material.opacity=.8;helper.renderOrder=10;scene.add(helper)
  if(id==='B')mesh.forEach(m=>m.visible=false)
  const grid=new T.GridHelper(12,48,0x577080,0x2d4556);grid.position.y=-.002;scene.add(grid)
  const light=new T.DirectionalLight(0xfff0d7,2.1);light.position.set(-2,4,3);scene.add(light,new T.HemisphereLight(0xcfe8ff,0xaec1cc,2.0))
  const pivotMaterial=new T.MeshBasicMaterial({color:colors[id],depthTest:false})
  const pivots=new T.InstancedMesh(new T.SphereGeometry(.0105,7,5),pivotMaterial,jointNames.length);pivots.frustumCulled=false;pivots.renderOrder=12;scene.add(pivots)
  const marks=new T.InstancedMesh(new T.SphereGeometry(.014,7,5),new T.MeshBasicMaterial({depthTest:false}),4);marks.frustumCulled=false;marks.renderOrder=12;scene.add(marks)
  const trail=new T.Group();scene.add(trail)
  return {scene,wrap,model,bones,rest,mesh,helper,grid,pivots,marks,trail,id}
 }
 const figures={A:figure(A,'A'),B:figure(A,'B'),C:figure(C,'C'),D:figure(D,'D'),E:figure(A,'E'),F:figure(A,'F')}
 const source=figures.A
 const raw=new T.AnimationMixer(source.model)
 const mixerClip=label=>{
  const normalized=label.normalize('NFKD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]/gi,'').toLowerCase()
  return A.animations.find(c=>c.name.normalize('NFKD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]/gi,'').toLowerCase()===normalized)
 }
 const clips=data.clips.map(info=>({...info,animation:mixerClip(info.label)}))
 if(clips.some(c=>!c.animation))throw Error('Clips incompatibles : '+A.animations.map(a=>a.name).join(', '))
 const options=(select,items)=>Object.entries(items).forEach(([k,label])=>select.add(new Option(label,k)))
 options(ui.clip,clips.map(c=>c.label));options(ui.left,config);options(ui.right,config)
 ui.left.value='A';ui.right.value='F';ui.clip.value=String(clips.findIndex(c=>c.label==='Transfert de poids'));ui.view.value='0'
 const flags={bones:false,joints:false,overlay:false,trace:false,wire:false,support:false,retarget:false}
 let playing=true,index=0,phase=0,active, last=0,dirty=true,trajectoryState,startStudy
 const color=new T.Color(),mat4=new T.Matrix4(),targetP=vec(),fixedPos=vec(),boneDir=vec(),desired=vec()
 const srcFoot=[vec(),vec()],srcKnee=[vec(),vec()]
 const axesF={x:new T.Vector3(1,0,0),y:new T.Vector3(0,1,0),z:new T.Vector3(0,0,1)}
 const footOffsets=[new T.Vector3(0,-.074,-.036),new T.Vector3(0,-.077,.128)]
 const localSole={}
 for (const f of Object.values(figures)){
  f.scene.updateMatrixWorld(true)
  for(const s of ['L','R']){
   const b=f.bones[key('Foot',s)]
   const anchor=b.getWorldPosition(vec())
   localSole[f.id+s]=footOffsets.map(offset=>b.worldToLocal(anchor.clone().add(offset)))
  }
 }
 function select(){
  index=+ui.clip.value;raw.stopAllAction()
  const clip=clips[index].animation
  active=raw.clipAction(clip).reset().setLoop(T.LoopOnce,1).play();active.clampWhenFinished=true;active.paused=true
  ui.seek.max=Math.round(clip.duration*sampleHz);phase=0;trajectoryState=null;dirty=true
  source.wrap.position.set(0,0,0);active.time=0;raw.update(0);source.scene.updateMatrixWorld(true)
  startStudy={hip:source.bones.Hips.getWorldPosition(vec()).toArray(),foot:['L','R'].map(s=>source.bones[key('Foot',s)].getWorldPosition(vec()).toArray()),footQ:['L','R'].map(s=>source.bones[key('Foot',s)].getWorldQuaternion(new T.Quaternion()))}
  ui.dir.disabled=clips[index].label!=='Transfert de poids'
  if(!playing){playing=true;ui.play.textContent='Pause'}
 }
 function rotateWorld(f,b,from,to){
  q1.setFromUnitVectors(boneDir.copy(from).normalize(),desired.copy(to).normalize())
  b.getWorldQuaternion(q2);b.parent.getWorldQuaternion(q3).invert()
  b.quaternion.copy(q3.multiply(q1).multiply(q2));f.model.updateMatrixWorld(true)
 }
 function adjust(f){
  for(const [i,s] of ['L','R'].entries()){
   const h=f.bones[key('Thigh',s)],k=f.bones[key('Shin',s)],a=f.bones[key('Foot',s)]
   h.getWorldPosition(vh);k.getWorldPosition(vk);a.getWorldPosition(va)
   const result=kneeTarget(vh,srcFoot[i],srcKnee[i],vh.distanceTo(vk),vk.distanceTo(va),targetP,fixedPos)
   if(!result)continue
   rotateWorld(f,h,vx.subVectors(vk,vh),vy.subVectors(targetP,vh))
   k.getWorldPosition(vk);a.getWorldPosition(va)
   rotateWorld(f,k,vx.subVectors(va,vk),vy.subVectors(fixedPos,vk))
   source.bones[key('Foot',s)].getWorldQuaternion(q1);a.parent.getWorldQuaternion(q2).invert()
   a.quaternion.copy(q2.multiply(q1));f.model.updateMatrixWorld(true)
  }
 }
 function applyStudy(f,t,label,root){
  if(!studyClips.includes(label))return
  const p=studyPose(label,t,f.id,+ui.dir.value,{hip:root,foot:srcFoot.map(v=>v.toArray())},startStudy)
  const anchored=f.id==='F'&&label==='Transfert de poids'
  const pelvis=f.bones.Hips
  pelvis.position.copy(pelvis.parent.worldToLocal(targetP.fromArray(p.hip)))
  // Small opposition of torso and pelvis, not shared rig mutations.
  const chest=f.bones.Chest
  chest.quaternion.multiply(q1.setFromAxisAngle(axesF.z,p.roll)).multiply(q1.setFromAxisAngle(axesF.y,p.turn)).multiply(q1.setFromAxisAngle(axesF.x,p.lean))
  f.model.updateMatrixWorld(true)
  if(anchored){
   // Counter-swing follows the push. Use the actual shoulder rotation basis.
   for(const s of ['L','R']){
    const b=f.bones[key('UpperArm',s)]
    b.getWorldQuaternion(q2);b.parent.getWorldQuaternion(q3).invert()
    b.quaternion.copy(q3.multiply(q1.setFromAxisAngle(axesF.x,p.arm*(s==='L'?1:-1))).multiply(q2))
   }
   f.model.updateMatrixWorld(true)
  }
  for(const [i,s] of ['L','R'].entries()){
   const h=f.bones[key('Thigh',s)], k=f.bones[key('Shin',s)], a=f.bones[key('Foot',s)]
   h.getWorldPosition(vh);k.getWorldPosition(vk);a.getWorldPosition(va)
   const has=kneeTarget(vh,vz.fromArray(p.foot[i]),srcKnee[i],vh.distanceTo(vk),vk.distanceTo(va),targetP,fixedPos)
   if(!has)continue
   rotateWorld(f,h,vx.subVectors(vk,vh),vy.subVectors(targetP,vh))
   k.getWorldPosition(vk); a.getWorldPosition(va)
   rotateWorld(f,k,vx.subVectors(va,vk),vy.subVectors(fixedPos,vk))
   if(anchored)q1.copy(startStudy.footQ[i]);else source.bones[key('Foot',s)].getWorldQuaternion(q1)
   a.parent.getWorldQuaternion(q2).invert()
   a.quaternion.copy(q2.multiply(q1));f.model.updateMatrixWorld(true)
  }
 }
 function pose(t,list,track=true,overlay=false){
  source.wrap.position.set(0,0,0);active.time=t;raw.update(0);source.scene.updateMatrixWorld(true)
  const root=source.bones.Hips.getWorldPosition(vec1), label=clips[index].label, rx=label==='Transfert de poids'?0:root.x,rz=label==='Transfert de poids'?0:root.z,rootArray=root.toArray()
  for(const [i,s] of ['L','R'].entries()){
   source.bones[key('Foot',s)].getWorldPosition(srcFoot[i]);source.bones[key('Shin',s)].getWorldPosition(srcKnee[i])
  }
  for(const f of list){
   f.wrap.position.set(0,0,0)
   if(f.id!=='A'){
    for(const n of names){
     const b=f.bones[n],a=source.bones[n];if(!b||!a)continue
     const sr=source.rest[n],tr=f.rest[n]
     if(f.id==='D'){b.quaternion.copy(tr.q).multiply(q1.copy(sr.inverse).multiply(a.quaternion));b.position.copy(tr.p).add(vx.copy(a.position).sub(sr.p))}
     else{b.quaternion.copy(a.quaternion);b.position.copy(a.position)}
    }
    f.scene.updateMatrixWorld(true)
    if(f.id==='D'&&flags.retarget)adjust(f)
    if(f.id==='E'||f.id==='F')applyStudy(f,t,label,rootArray)
   }
   if(track)f.wrap.position.set(-rx,0,-rz)
   f.wrap.updateMatrixWorld(true)
  }
  return [rx,rz]
 }
 function feedback(f){
  f.pivots.visible=flags.joints;f.helper.visible=flags.bones||f.id==='B';f.marks.visible=flags.support;f.trail.visible=flags.trace
  f.mesh.forEach(m=>m.material.wireframe=flags.wire)
  if(flags.joints)jointNames.forEach((n,j)=>{f.bones[n].getWorldPosition(vx);f.pivots.setMatrixAt(j,mat4.makeTranslation(vx.x,vx.y,vx.z))})
  if(flags.joints)f.pivots.instanceMatrix.needsUpdate=true
  if(flags.support){
   let i=0
   for(const s of ['L','R'])for(const p of localSole[f.id+s]){
    f.bones[key('Foot',s)].localToWorld(vx.copy(p));f.marks.setMatrixAt(i,mat4.makeTranslation(vx.x,vx.y,vx.z));f.marks.setColorAt(i++,color.set(vx.y<.03?0xb7ee79:0xffaf7b))
   }
   f.marks.instanceMatrix.needsUpdate=true;f.marks.instanceColor.needsUpdate=true
  }
 }
 function clearTrail(f){for(const line of [...f.trail.children]){line.geometry.dispose();line.material.dispose();line.removeFromParent()}}
 function trails(list){
  for(const f of list)clearTrail(f)
  const points=list.map(()=>guideNames.map(()=>[]))
  for(let i=0;i<=60;i++){
   pose(i/60*clips[index].animation.duration,list)
   for(const [n,f] of list.entries())guideNames.forEach((g,j)=>points[n][j].push(f.bones[g].getWorldPosition(vec())))
  }
  for(const [n,f] of list.entries())points[n].forEach((p,j)=>{
   const l=new T.Line(new T.BufferGeometry().setFromPoints(p),new T.LineBasicMaterial({color:[0xb6f17f,0x8febff,0xffac76,0x40b8ff,0xff7649][j],depthTest:false,transparent:true,opacity:.65}));l.renderOrder=8;f.trail.add(l)
  })
 }
 const renderSize=new T.Vector2()
 const overlayDefs=[['Thigh','Shin','Foot','Toe'],['UpperArm','Forearm','Hand']]
 const overlayPool=[0,1].flatMap(slot=>['L','R'].flatMap(side=>overlayDefs.map(ns=>{
  const positions=new T.BufferAttribute(new Float32Array(ns.length*3),3);positions.setUsage(T.DynamicDrawUsage)
  const g=new T.BufferGeometry();g.setAttribute('position',positions)
  const line=new T.Line(g,new T.LineBasicMaterial({color:slot?0xffab7f:0x85e6ed,depthTest:false,transparent:true,opacity:.96}))
  line.renderOrder=20;line.frustumCulled=false;return {slot,side,ns,line,positions}
 })))
 function paint(){
  const f1=figures[ui.left.value],f2=figures[ui.right.value],pair=[...new Set([f1,f2])]
  const c=r.domElement,ratio=Math.min(devicePixelRatio,1.35),w=Math.ceil(c.clientWidth*ratio),h=Math.ceil(c.clientHeight*ratio)
  r.getSize(renderSize);if(renderSize.x!==w||renderSize.y!==h)r.setSize(w,h,false)
  const state=[index,ui.left.value,ui.right.value,flags.retarget,ui.dir.value].join(':')
  if(flags.trace&&trajectoryState!==state){trails(pair);trajectoryState=state}
  const [rx,rz]=pose(phase,pair)
  const vw=flags.overlay?w:Math.floor(w/2), a=+ui.view.value*Math.PI/180, half=Math.max(.91,.42*h/vw)
  cam.left=-half*vw/h;cam.right=half*vw/h;cam.top=half;cam.bottom=-half;cam.near=.04;cam.far=15
  cam.position.set(Math.sin(a)*4,.88,Math.cos(a)*4);cam.lookAt(0,.84,0);cam.updateProjectionMatrix()
  for(const f of pair){f.grid.position.set(-rx%.25,-.002,-rz%.25);feedback(f)}
  $('stage').dataset.overlay=String(flags.overlay)
  if(flags.overlay){
   // Compare pivots in the same scene/camera. The overlay never duplicates a mesh.
   for(const {slot,side,ns,line,positions} of overlayPool){
    const f=slot?f2:f1
    ns.forEach((n,j)=>{f.bones[key(n,side)].getWorldPosition(vx);positions.setXYZ(j,vx.x,vx.y,vx.z)})
    positions.needsUpdate=true;f1.scene.add(line)
   }
   r.setViewport(0,0,w,h);r.setScissor(0,0,w,h);r.render(f1.scene,cam)
   for(const {line} of overlayPool)line.removeFromParent()
  }else for(const [i,f] of [f1,f2].entries()){r.setViewport(i*vw,0,i===0?vw:w-vw,h);r.setScissor(i*vw,0,i===0?vw:w-vw,h);r.render(f.scene,cam)}
  $('tag1').textContent=flags.overlay?config[f1.id]+' / '+config[f2.id]:config[f1.id];$('tag2').textContent=config[f2.id]
  ui.seek.value=Math.round(phase*sampleHz);$('readout').value=phase.toFixed(2)+' s · '+ui.seek.value+'/'+ui.seek.max
  const sample=supportStatus(clips[index].label,phase,pair.some(f=>f.id==='F')?'F':f2.id,+ui.dir.value)
  if($('phase').textContent!==sample.label)$('phase').textContent=sample.label
 }
 function toggle(){playing=!playing;if(playing&&phase>=clips[index].animation.duration-.001)phase=0;ui.play.textContent=playing?'Pause':'Lecture';dirty=true}
 function seek(n){if(playing)toggle();phase=Math.min(clips[index].animation.duration,Math.max(0,+n/sampleHz));dirty=true}
 ui.play.onclick=toggle;ui.seek.oninput=()=>seek(ui.seek.value);ui.prev.onclick=()=>seek(+ui.seek.value-1);ui.next.onclick=()=>seek(+ui.seek.value+1);ui.clip.onchange=select
 for(const n of Object.keys(flags))ui[n].onclick=()=>{flags[n]=!flags[n];ui[n].setAttribute('aria-pressed',String(flags[n]));dirty=true}
 for(const n of ['left','right','view','speed','dir'])ui[n].onchange=()=>{dirty=true}
 new ResizeObserver(()=>{dirty=true}).observe(r.domElement)
 const xyz=(p,a,b)=>100*Math.hypot(...p[a].map((x,i)=>x-p[b][i]))
 const m=(n,p)=>{const a=xyz(p,n[0],n[1]);return a.toFixed(1)+' cm'}
 const rows=[
  ['Hanche–genou G','Thigh.L','Shin.L'],['Genou–cheville G','Shin.L','Foot.L'],['Hanche–genou D','Thigh.R','Shin.R'],['Genou–cheville D','Shin.R','Foot.R'],
  ['Écart entre hanches','Thigh.L','Thigh.R'],['Bassin–thorax','Hips','Chest'],['Cou–tête (pivots)','Neck','Head'],['Épaule–coude G','UpperArm.L','Forearm.L'],['Coude–poignet G','Forearm.L','Hand.L'],['Cheville–orteils G','Foot.L','Toe.L']]
 $('measure').innerHTML='<table><thead><tr><th>Distance 3D</th><th>A–C</th><th>D</th></tr></thead><tbody>'+rows.map(([label,...n])=>'<tr><td>'+label+'</td><td>'+m(n,data.restC)+'</td><td>'+m(n,data.restD)+'</td></tr>').join('')+'</tbody></table>'
 select()
 window.stpAnatomy={clips:clips.map(c=>[c.label,c.animation.duration]),pose:(label,t,retarget=false,direction=1)=>{
  ui.clip.value=clips.findIndex(c=>c.label===label);if(index!==+ui.clip.value)select();flags.retarget=retarget;ui.dir.value=String(direction);
  pose(t,Object.values(figures),false);
  return Object.fromEntries(Object.entries(figures).map(([k,f])=>[k,Object.fromEntries(jointNames.map(n=>[n,f.bones[n].getWorldPosition(vec()).toArray()]))]))
 },feet:(id)=>{
  const result={L:{minY:Infinity,xMin:Infinity,xMax:-Infinity},R:{minY:Infinity,xMin:Infinity,xMax:-Infinity}}
  const p=vec(),f=figures[id]
  for(const mesh of f.mesh){
   const name=mesh.name;if(!/^(25|26)/.test(name))continue
   const s=name.endsWith('G')?'L':name.endsWith('D')?'R':null;if(!s)continue
   const r=result[s], count=mesh.geometry.attributes.position.count
   for(let i=0;i<count;i++){
    mesh.getVertexPosition(i,p);mesh.localToWorld(p);r.minY=Math.min(r.minY,p.y)
    if(p.y<.008){r.xMin=Math.min(r.xMin,p.x);r.xMax=Math.max(r.xMax,p.x)}
   }
  }
  return result
 },renderer:r}
 function frame(now){
  if(playing&&last){phase+=Math.min(.05,(now-last)/1000)*+ui.speed.value;if(phase>clips[index].animation.duration){if(clips[index].label==='Transfert de poids'){phase=clips[index].animation.duration;playing=false;dirty=true;ui.play.textContent='Rejouer'}else phase=0}}
  last=now;if(playing||dirty){paint();dirty=false}requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
init().catch(err=>{$('error').textContent=err.message;console.error(err)})
