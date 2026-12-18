import {paint} from './weights.js'
import {zones} from './boots.js'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fit,standard,small,tall} from './fit.js'
const $=id=>document.getElementById(id)
const labels={
 TourG:'Tour gauche · 360°',TourD:'Tour droit · 360°',
 PivotG90:'Pivot gauche · 90°',PivotD90:'Pivot droit · 90°',
 PivotG180:'Demi-tour gauche',PivotD180:'Demi-tour droit',
 Appuis:'Appuis rapides',FeinteG:'Feinte gauche',FeinteD:'Feinte droite',
 Flexion:'Flexion profonde',Equilibre:'Équilibre',Transfert:'Transfert latéral',Micro:'Micro-appuis',Course:'Course',Relance:'Accélération et freinage',Coupe:'Changement de direction',Dissociation:'Bassin et thorax',Frappe:'Frappe',Deroule:'Déroulé du pied'}
async function start(){
 const box=$('viewport'),canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true}):null
 const ctx=renderer?null:canvas.getContext('2d')
 box.prepend(canvas)
 $('actor').textContent=gl?'YANIS  /  STP HUMANOID':'YANIS  /  ARTICULATIONS'
 $('details').textContent=gl?'45 os de déformation. Active le maillage pour examiner les plis et le squelette pour afficher les articulations.':'WebGL 2 indisponible. Seules les articulations sont projetées. Ouvre le lien dans Safari pour inspecter la peau.'
 if(!gl){$('skinPanel').hidden=true;$('wire').closest('label').hidden=true;$('bones').checked=true;$('bones').disabled=true}
 const file=await new GLTFLoader().loadAsync('./Yanis-Runtime.glb?v=app02',e=>window.stpStartup.status('Yanis · '+(e.loaded/1e6).toFixed(1)+' Mo'))
 for(const pad of Object.keys(zones))$('zone').add(new Option(pad,pad))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.04,60)
 const sun=new T.DirectionalLight(0xffefd7,2.3);sun.position.set(3,5,4)
 const fill=new T.DirectionalLight(0xc9eaff,2);fill.position.set(-4,3,-2)
 scene.add(sun,fill,new T.HemisphereLight(0xffffff,0xadc2dd,1.65),new T.GridHelper(12,48,0x527a90,0x314657))
 function make(config){
  const rig=fit(file,config),helper=new T.SkeletonHelper(rig.model)
  helper.material.depthTest=false;helper.renderOrder=10
  const points=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xe1ff7f,size:.023,depthTest:false,transparent:true}))
  points.renderOrder=11
  points.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(rig.joints.length*3),3))
  points.frustumCulled=false
  const rings=rig.soles.map(()=>{const ring=new T.Mesh(new T.RingGeometry(.099,.11,32),new T.MeshBasicMaterial({side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;scene.add(ring);return ring})
  const dots=rig.contacts.map(()=>{
   const dot=new T.Mesh(new T.SphereGeometry(.02,12,8),new T.MeshBasicMaterial({color:0xffae39,depthTest:false,transparent:true}))
   dot.renderOrder=15;scene.add(dot);return dot
  })
  scene.add(rig.group,helper,points)
  return {...rig,helper,points,rings,dots}
 }
 function remove(r){
  paint(r,'')
  scene.remove(r.group,r.helper,r.points,...r.rings,...r.dots)
  for(const m of [...r.meshes,r.helper,r.points,...r.rings,...r.dots]){m.geometry.dispose();m.material.dispose();m.skeleton?.dispose()}
 }
 let active=make(standard),ref,config={...standard},yaw=.35,playing=true,t=0,last=0,dirty=false
 for(const [k,v] of Object.entries(labels))$('clip').add(new Option(v,k))
 for(const [id,label,lo,hi] of [['height','Taille · cm',155,195],['legs','Jambes',94,106],['arms','Bras',94,106],['width','Épaules',91,110],['build','Corpulence',92,109]]){
  const l=document.createElement('label')
  l.className='slider';l.innerHTML=label+'<input type="range" id="'+id+'" min="'+lo+'" max="'+hi+'"><output></output>'
  $('sliders').append(l)
  $(id).oninput=()=>{config[id]=+$(id).value;l.lastChild.value=config[id];dirty=true}
 }
 function reset(){
  config={...[standard,small,tall][$('preset').selectedIndex]}
  for(const k of Object.keys(config)){$(k).value=config[k];$(k).nextSibling.value=config[k]}
  dirty=true
 }
 $('preset').onchange=reset
 for(const k of Object.keys(config)){$(k).value=config[k];$(k).nextSibling.value=config[k]}
 const pause=b=>{playing=!b;$('pause').textContent=b?'Lecture':'Pause'}
 const duration=()=>file.animations.find(c=>c.name===$('clip').value).duration
 $('clip').onchange=()=>{t=0;pause(false)}
 $('step').onclick=()=>{pause(true);t=(t+1/30)%duration()}
 $('pause').onclick=()=>{if(!playing&&t>=duration())t=0;pause(playing)}
 $('seek').oninput=()=>{pause(true);t=duration()*$('seek').value/1000}
 $('view').onclick=()=>yaw+=Math.PI/4
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))yaw-=e.movementX*.013}
 const v=new T.Vector3()
 function project(o){
  v.setFromMatrixPosition(o.matrixWorld).project(camera)
  return [(1+v.x)*canvas.width/2,(1-v.y)*canvas.height/2]
 }
 function show(r,x){
  r.group.position.x=x
  const m=r.sample($('clip').value,t)
  const points=r.points.geometry.attributes.position
  r.points.visible=r.helper.visible=$('bones').checked
  paint(r,$('skinMode').value)
  for(const mesh of r.meshes)mesh.material.wireframe=$('wire').checked
  r.joints.forEach((b,i)=>{
   v.setFromMatrixPosition(b.matrixWorld);points.setXYZ(i,v.x,v.y,v.z)
   if(ctx){
    const p=project(b)
    if(b.parent.isBone){
     ctx.strokeStyle='#8cc5df';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...project(b.parent));ctx.lineTo(...p);ctx.stroke()
    }
    ctx.fillStyle='#ddff70';ctx.beginPath();ctx.arc(...p,4,0,Math.PI*2);ctx.fill()
   }
  })
  points.needsUpdate=true
  r.rings.forEach((ring,j)=>{
   const foot=r.model.getObjectByName(j?'FootL':'FootR')
   ring.position.setFromMatrixPosition(foot.matrixWorld);ring.position.y=.003
   ring.visible=$('feet').checked
   const color=m.heights[j]<.005?'#d2fc58':'#50cfff'
   ring.material.color.set(color)
   if(ctx&&ring.visible){ring.updateMatrixWorld();ctx.strokeStyle=color;ctx.beginPath();ctx.ellipse(...project(ring),18,5,0,0,2*Math.PI);ctx.stroke()}
  })
  const distances=r.dots.map((dot,j)=>{
   dot.visible=$('feet').checked
   r.contacts[j][$('zone').selectedIndex].point(dot.position)
   if(ctx&&dot.visible){dot.updateMatrixWorld();ctx.fillStyle='#ffae39';ctx.beginPath();ctx.arc(...project(dot),5,0,Math.PI*2);ctx.fill()}
   return Math.round(dot.position.y*1000)
  })
  $('padHeight').textContent='G '+distances[0]+' mm   D '+distances[1]+' mm'
  return m
 }
 function frame(now){
  const dt=Math.max(0,Math.min(.08,(now-last)/1000));last=now
  if(dirty){remove(active);active=make(config);dirty=false}
  const duo=$('dual').checked
  if(duo&&!ref)ref=make(standard)
  if(!duo&&ref){remove(ref);ref=null}
  const w=box.clientWidth,h=box.clientHeight
  const pixel=Math.min(devicePixelRatio,1.5)
  if(canvas.width!==Math.floor(w*pixel)||canvas.height!==Math.floor(h*pixel)){
   if(renderer){renderer.setPixelRatio(pixel);renderer.setSize(w,h,false)}
   else{canvas.width=w*pixel;canvas.height=h*pixel}
  }
  camera.aspect=w/h;camera.updateProjectionMatrix()
  const dist=4.55*Math.max(1,(duo?1.18:.63)/camera.aspect)/+$('zoom').value
  camera.position.set(Math.sin(yaw)*dist,1.23,Math.cos(yaw)*dist)
  camera.lookAt(0,.92,0);camera.updateMatrixWorld()
  if(playing){
   t+=dt*Number($('rate').value)
   if(t>=duration()&&$('clip').value.startsWith('Pivot')){
    t=duration();pause(true)
   }else t%=duration()
  }
  ctx?.clearRect(0,0,canvas.width,canvas.height)
  if(ref)show(ref,-.62)
  const m=show(active,duo?.62:0)
  renderer?.render(scene,camera)
  $('seek').value=1000*t/duration()
  $('action').textContent=labels[$('clip').value]
  $('status').textContent=duo?'Référence  /  variation':config.height+' cm'
  $('score').textContent=t.toFixed(2)+' s'
  $('values').textContent='G '+(m.heights[1]*1000).toFixed(1)+' mm   D '+(m.heights[0]*1000).toFixed(1)+' mm\nCorrection verticale '+(m.lift*1000).toFixed(1)+' mm'
  window.stpStartup.ready();requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
start().catch(e=>window.stpStartup.fail(e.message))
