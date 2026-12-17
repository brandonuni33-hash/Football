import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
const clean=location.search.includes('clean')
if(clean)document.body.classList.add('clean')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:clean})
document.body.appendChild(renderer.domElement)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(26,1,.005,25)
if(clean)scene.background=new T.Color(0xe4e3e1)
const control=new OrbitControls(camera,renderer.domElement)
control.minDistance=.12;control.maxDistance=8
control.enablePan=true;control.autoRotateSpeed=2
const hemi=new T.HemisphereLight(0xfffaf3,0xe9dddd,1.52)
scene.add(hemi)
function lamp(color,strength,x,y,z){
 let l=new T.DirectionalLight(color,strength);l.position.set(x,y,z);scene.add(l)
}
lamp(0xffeee0,1.62,3,4,4);lamp(0xdae6ff,.7,-3,1,1.5);lamp(0xfff6e5,2.4,-3,2,-3)
const canvas=document.createElement('canvas');canvas.width=canvas.height=256
const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
g.addColorStop(0,'rgba(22,16,20,.62)');g.addColorStop(1,'rgba(22,16,20,0)')
ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
for(let x of [-.20,.20,0]){
 const shadow=new T.Mesh(new T.PlaneGeometry(x?.2:1.9,x?.44:.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:x?1:.42,depthWrite:false}))
 shadow.rotation.x=-Math.PI*.5;shadow.position.set(x,-.001,x?.07:.02);scene.add(shadow)
}
const msg=document.getElementById('msg')
const gltf=await new GLTFLoader().loadAsync('./Master-A.glb',e=>{
 if(e.total)msg.textContent='Chargement · '+Math.round(100*e.loaded/e.total)+' %'
}).catch(error=>{msg.textContent='Chargement interrompu. Actualise la page.';throw error})
const obj=gltf.scene;scene.add(obj)
let mats=[],tris=0
obj.traverse(m=>{if(!m.isMesh)return
 tris+=m.geometry.index.count/3
 if(m.material.map)m.material.map.anisotropy=4
 mats.push([m,m.material])})
const clay=new T.MeshStandardMaterial({color:0xb4a696,roughness:.7})
const wire=new T.MeshBasicMaterial({color:0x151f26,wireframe:true})
let view=0,dirty=true
function render(){renderer.render(scene,camera);dirty=false}
function style(i){
 for(let [m,s] of mats)m.material=[s,clay,wire][i]
 document.querySelectorAll('#look button').forEach((b,j)=>b.classList.toggle('on',i===j))
 dirty=true
}
function frame(i,yaw=0,el=0,scale=1){
 view=i
 const [x,y,z,h]=[[0,.883,0,1.996],[0,1.616,.023,.386],[.438,.914,.078,.304],[0,.122,.06,.37]][i]
 const d=(clean?1:Math.max(1,innerHeight/Math.max(200,innerHeight-125)))*h*.5/Math.tan(camera.fov*Math.PI/360)*Math.max(1,[.67,.67,.67,1.84][i]/camera.aspect/(clean?1:Math.max(1,innerHeight/Math.max(200,innerHeight-125))))*scale
 control.target.set(x,y+(clean?0:i===0?-.027:0),z)
 camera.position.setFromSphericalCoords(d,Math.PI/2-el,yaw).add(control.target)
 control.update()
 document.querySelectorAll('#cam button').forEach((b,j)=>{if(j<4)b.classList.toggle('on',i===j)})
 render()
}
function resize(){
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio))
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();frame(view)
}
addEventListener('resize',resize)
control.addEventListener('change',()=>dirty=true)
document.querySelectorAll('#look button').forEach((b,i)=>b.onclick=()=>style(i))
document.querySelectorAll('#cam button').forEach((b,i)=>b.onclick=()=>{if(i===4)b.classList.toggle('on',control.autoRotate=!control.autoRotate);else frame(i,[0,.36,.95,.38][i],i===3?.34:0)})
document.getElementById('msg').remove()
document.getElementById('stats').textContent=tris.toLocaleString('fr')+' triangles · Rotation et zoom au doigt'
resize()
window.lab={frame,style,tris,draw:()=>renderer.domElement.toDataURL('image/jpeg',.95)}
if(!clean){
 const stats=document.getElementById('stats'),base=stats.textContent
 let last=0,from=0,count=0
 function meter(t){
  if(!control.autoRotate){if(from){from=0;stats.textContent=base}return}
  if(!from){from=t;count=0;return}
  count++
  if(t-from>1000){
   stats.textContent=tris.toLocaleString('fr')+' triangles · '+(1000*count/(t-from)).toFixed(1)+' i/s (rAF)'
   from=t;count=0
  }
 }
 renderer.setAnimationLoop(t=>{if(control.autoRotate)control.update(Math.min(.06,(t-last)*.001));last=t;if(dirty)render();meter(t)})
}
