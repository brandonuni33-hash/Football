import * as T from 'three'
import {createActor,loadActors,shades,type Actor} from './actors'
import {buildCity} from './city'
import type {Match} from './sim'
export type Profile={ first:string,last:string,skin:number,hair:number,tint:number,height:number,weight:number,position:string,foot:string,country:string,other:string,child:string }
const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const cam=new T.PerspectiveCamera(42,1,.05,190)
let renderer:T.WebGLRenderer, pitch:T.Scene, dressing:T.Scene
let preview:Actor|undefined, team:Actor[]=[], shadows:T.Mesh[]=[]
let contacts:T.InstancedMesh
const footShadow=new T.Object3D()
let mode='off', quality=matchMedia('(pointer:coarse)').matches?1:2
let autoScale=1,slowTime=0,fastTime=0
let time=0, focusX=0,focusZ=0,dist=16,shot=0
let setup:Promise<void>|undefined
const ball=new T.Mesh(new T.SphereGeometry(.142,24,16),new T.MeshStandardMaterial({roughness:.65}))
const ring=new T.Mesh(new T.RingGeometry(.5,.56,48),new T.MeshBasicMaterial({color:0xffcb49,side:T.DoubleSide}))
ring.rotation.x=-Math.PI/2
const spot=new T.Mesh(new T.RingGeometry(.205,.228,36),new T.MeshBasicMaterial({color:0xffffff}))
spot.rotation.x=-Math.PI/2
function resize(){
 if(!renderer||mode==='off')return
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 renderer.setPixelRatio(autoScale*Math.min(devicePixelRatio,[.9,1.4,2][quality],Math.sqrt([760000,1450000,2800000][quality]/(w*h))))
 renderer.setSize(w,h,false)
 cam.aspect=w/h
 cam.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
new ResizeObserver(resize).observe(canvas)
export function graphics(next=false){
 if(next){ autoScale=1;slowTime=fastTime=0;quality=(quality+1)%3; resize();renderer.shadowMap.enabled=quality===2 }
 return ['Éco','Fluide','Détaillé'][quality]
}
function build(){
 if(renderer)return
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=quality===2
 renderer.shadowMap.type=T.PCFShadowMap
 dressing=new T.Scene()
 const sun=new T.DirectionalLight(0xffedd7,2.3),rim=new T.DirectionalLight(0xc8ddff,3.8)
 sun.position.set(-2.2,3.7,3.8);rim.position.set(-2,3,-2)
 dressing.add(new T.HemisphereLight(0xfffaff,0xa5acca,1.68),sun,rim)
}
function hero(p:Profile){
 const a=createActor(0,{skin:p.skin,hair:p.hair,hairColor:shades[p.tint],number:10,left:p.foot==='Gauche'})
 const w=1+(p.weight-56)*.006
 a.root.scale.set(w,p.height/165,w)
 return a
}
export function hide(){
 mode='off';canvas.className=''
 if(preview){dressing.remove(preview.root);preview.dispose();preview=undefined}
}
let portraitTarget=0,zoom=0
export async function showHero(p:Profile,close=false){
 portraitTarget=close?1:0
 mode='portrait';canvas.className='portrait'
 build();resize();await loadActors()
 if(mode!=='portrait')return
 if(preview){dressing.remove(preview.root);preview.dispose()}
 preview=hero(p); dressing.add(preview.root)
}
export function portraitFrame(dt:number){
 if(mode!=='portrait'||!preview)return
 time+=dt
 zoom=T.MathUtils.damp(zoom,portraitTarget,9,dt)
 const h=preview.root.scale.y
 const eye=T.MathUtils.lerp(1.12,1.51*h,zoom)
 const distance=T.MathUtils.lerp(Math.max(3.66,1.72/cam.aspect),Math.max(1.24*h,.89/cam.aspect),zoom)
 cam.fov=31;cam.position.set(0,eye,distance)
 cam.lookAt(0,T.MathUtils.lerp(.92,1.392*h,zoom),0);cam.updateProjectionMatrix()
 preview.root.rotation.y=.27+Math.sin(time*.7)*.18
 preview.update(dt,0);renderer.render(dressing,cam)
}
function texture(size:number,draw:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d')!)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
export function prepareCity(){
 build()
 return setup??=(async()=>{
 pitch=new T.Scene()
 await Promise.all([buildCity(pitch,16,8.1,2.23,2),loadActors()])
 ball.material.map=texture(256,g=>{
  g.fillStyle='#fffcde';g.fillRect(0,0,256,256);g.fillStyle='#14203a'
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
   g.beginPath()
   for(let k=0;k<5;k++)g.lineTo((i+j%2*.5)*51.2+16*Math.cos(k*1.257),(j+.5)*64+19*Math.sin(k*1.257))
   g.fill()
  }
 });ball.castShadow=true
 const tex=texture(64,g=>{const gr=g.createRadialGradient(32,32,1,32,32,32);gr.addColorStop(0,'#100d17c0');gr.addColorStop(1,'#100d1700');g.fillStyle=gr;g.fillRect(0,0,64,64)})
 const geo=new T.PlaneGeometry(1,1),mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
 shadows=Array.from({length:9},(_,i)=>{const s=new T.Mesh(geo,mat);s.rotation.x=-Math.PI/2;s.scale.set(i===8?.55:1.55,i===8?.5:.84,1);pitch.add(s);return s})
 contacts=new T.InstancedMesh(geo,mat,16)
 contacts.instanceMatrix.setUsage(T.DynamicDrawUsage)
 contacts.frustumCulled=false
 contacts.renderOrder=1
 pitch.add(ball,ring,spot,contacts)
 })().catch(e=>{setup=undefined;throw e})
}
export async function stadium(p:Profile){
 hide();mode='pitch';canvas.className='pitch'
 await prepareCity();resize()
 team.forEach(a=>{pitch.remove(a.root);a.dispose()})
 team=Array.from({length:8},(_,i)=>i?createActor(i):hero(p))
 team.forEach(a=>pitch.add(a.root));shot=0
}
const point=new T.Vector3()
export function renderMatch(m:Match,dt:number,snap=false){
 if(dt>0&&matchMedia('(pointer:coarse)').matches){
  slowTime=dt>.026?slowTime+dt:Math.max(0,slowTime-dt*.5)
  fastTime=dt<.019?fastTime+dt:Math.max(0,fastTime-dt)
  if(slowTime>1.8||fastTime>6){
   const next=T.MathUtils.clamp(autoScale+(slowTime>1.8?-.12:.06),.72,1)
   slowTime=fastTime=0
   if(next!==autoScale){autoScale=next;resize()}
  }
 }
 const h=m.players[0], b=m.ball
 for(const p of m.players){
  const a=team[p.id],r=a.root
  r.position.set(p.x,0,p.z)
  shadows[p.id].position.set(p.x,.014,p.z)
  a.update(dt,Math.hypot(p.vx,p.vz),p.action,0,p.actionTime,{player:p,ball:b,snap,quality})
  a.feet.forEach((f,i)=>{
   const density=1-T.MathUtils.smoothstep(f.y,.09,.38)
   footShadow.position.set(f.x+.055*Math.sin(r.rotation.y),.016,f.z+.055*Math.cos(r.rotation.y))
   footShadow.rotation.set(-Math.PI/2,r.rotation.y,0,'YXZ')
   footShadow.scale.set(.32*density,.55*density,1)
   footShadow.updateMatrix()
   contacts.setMatrixAt(2*p.id+i,footShadow.matrix)
  })
 }
 contacts.instanceMatrix.needsUpdate=true
 ball.position.set(b.x,Math.max(.14,b.y),b.z)
 ball.rotation.z-=dt*b.vx*6;ball.rotation.x+=dt*b.vz*6
 shadows[8].position.set(b.x,.017,b.z)
 ring.position.set(h.x,.023,h.z);spot.position.set(b.x,.024,b.z)
 if(m.events.some(e=>e.type==='shoot'))shot=.65
 shot=Math.max(0,shot-dt)
 const w=cam.aspect<1?.49:shot?.72:m.owner===0?.37:.62
 const portrait=cam.aspect<1
 const gap=Math.abs(h.x-b.x),depth=Math.abs(h.z-b.z)
 const ease=snap?1:1-Math.exp(-dt*5.2)
 let cx=T.MathUtils.clamp(T.MathUtils.lerp(h.x,b.x,w)+T.MathUtils.clamp(b.vx*.085,-1,1)+(m.owner<3?.56:-.4),-12.5,12.5)
 if(portrait)cx=T.MathUtils.clamp(cx,h.x-6,h.x+6)
 const cz=T.MathUtils.clamp(T.MathUtils.lerp(h.z,b.z,w)+.08*b.vz,-5.7,5.7)
 focusX+=(cx-focusX)*ease;focusZ+=(cz-focusZ)*ease
 const distance=Math.max(13.6+depth*.51,Math.min(portrait?36:26,(gap*(portrait?1.12:1.55)+(portrait?5:7))/Math.max(.4,cam.aspect)),cam.aspect>2?14.8:0)
 dist+=(distance-dist)*(snap?1:1-Math.exp(-dt*3.4))
 const angle=(portrait?40:30+Math.min(7,depth*.7))*Math.PI/180
 cam.fov=portrait?57:43;cam.updateProjectionMatrix()
 cam.position.set(focusX,dist*Math.sin(angle)+.55,focusZ+dist*Math.cos(angle))
 cam.lookAt(focusX,.55,focusZ)
 renderer.render(pitch,cam)
 return point.set(h.x,pHeight()+.28,h.z).project(cam)
}
function pHeight(){return team[0].root.scale.y*1.65}


// Retain the same pitch, players and light for the transition into play.
export function arrival(m:Match,dt:number,elapsed:number){
 const a=m.players[0]
 const t=Math.min(1,elapsed/5)
 for(const p of m.players)team[p.id].update(dt,0)
 cam.fov=cam.aspect<1?62:52
 cam.position.set(a.x-2.7+t,1.22+t*.6,a.z+5.25)
 cam.lookAt(a.x+1.15,1.7,a.z-.25)
 cam.updateProjectionMatrix()
 renderer.render(pitch,cam)
}
