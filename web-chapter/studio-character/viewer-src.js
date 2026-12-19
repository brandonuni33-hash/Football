import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
const clean=location.search.includes('clean')
if(clean)document.body.classList.add('clean')
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:clean})

const $=id=>document.getElementById(id)
const stage=$('scene'), el=renderer.domElement, msg=$('msg')
stage.appendChild(el)
renderer.autoClear=false
const scene=new T.Scene(), perspective=new T.PerspectiveCamera(26,1,.005,35)
const ortho=new T.OrthographicCamera(-1,1,1,-1,.005,35)
let camera=perspective,control,dirty=true,view=0,mode=1,look=0,width=0,height=0,spinning=false
if(clean)scene.background=new T.Color(0xe4e3e1)
const hemi=new T.HemisphereLight(0xffffff,0xebe9e8,.92)
scene.add(hemi)
function lamp(color,strength,x,y,z){
 let l=new T.DirectionalLight(color,strength);l.position.set(x,y,z);scene.add(l)
}
lamp(0xfff7f0,2.26,3,4,4);lamp(0xe0ebff,.92,-3,1,1.5);lamp(0xfffbf4,2.6,-3,2,-3)
const canvas=document.createElement('canvas');canvas.width=canvas.height=256
const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(128,128,0,128,128,128)
g.addColorStop(0,'rgba(22,16,20,.62)');g.addColorStop(1,'rgba(22,16,20,0)')
ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
for(let x of [-.20,.20,0]){
 const shadow=new T.Mesh(new T.PlaneGeometry(x?.2:1.9,x?.44:.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:x?1:.42,depthWrite:false}))
 shadow.rotation.x=-Math.PI*.5;shadow.position.set(x,-.001,x?.07:.02);scene.add(shadow)
}
const runtimeQuery=new URLSearchParams(location.search).has("joueur")
const base=new URLSearchParams(location.search).has('a01')?'A01':'V4.2'
const models={}, loader=new GLTFLoader()
const fmt=x=>Number(x).toLocaleString('fr-FR')
const clay=new T.MeshStandardMaterial({color:0xbdb6a9,roughness:.72,side:T.DoubleSide})
const wire=new T.MeshBasicMaterial({color:0x1e2529,wireframe:true})
const ghost=new T.MeshBasicMaterial({transparent:true,opacity:.055,depthWrite:false,color:0x273337})
let focus='', pending, serial=0, fps=''
function activate(b,flag){b.classList.toggle('on',flag);b.setAttribute('aria-pressed',String(flag))}
function select(id,i){[...$(id).querySelectorAll('button')].forEach((b,j)=>activate(b,i===j))}
function clicks(id,f){[...$(id).querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>f(i))}
async function load(id){
 const data=id!=='A01'?await loadPortrait(id):await loader.loadAsync('Master-A.glb',e=>{
  if(e.total)msg.textContent=id+' · '+Math.round(100*e.loaded/e.total)+' %'
 })
 return mount(id,data,true)
}
function mount(id,data,check){
 const root=data.scene,meshes=[],mats=new Set()
 let tris=0
 root.traverse(o=>{
  if(!o.isMesh)return
  tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  const mat=o.material
  if(mat.map)mat.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  mats.add(mat)
  meshes.push({o,mat})
 })
 if(check&&cost[id].total!==tris)throw Error('GLB différent du relevé de triangles')
 root.visible=false
 scene.add(root)
 return models[id]={root,meshes,mats,tris}
}
function displayError(e){
 msg.textContent='Chargement interrompu. Actualise la page.'
 console.error(e)
}
const cost=await fetch('cost.json').then(r=>r.json()).catch(displayError)
for(const t of document.querySelectorAll('#version button:first-child,#slider .tag:first-child'))t.textContent=base==='V4.2'?'V4.2':base
if(!runtimeQuery)await load('V4.3').catch(displayError)
let runtimeKey=''
const active=()=>mode===4?runtimeKey:mode===0?base:'V4.3'
const handle=$('slider').querySelector('input')
function render(){
 renderer.setScissorTest(false)
 renderer.clear()
 function pass(id,x,w){
  if(w<=0)return
  for(const [key,m] of Object.entries(models))m.root.visible=key===id
  if(mode===2){renderer.setScissor(x,0,w,height);renderer.setScissorTest(true)}
  renderer.render(scene,camera)
 }
 if(mode===2){
  let x=Math.round(width*handle.valueAsNumber/100)
  pass(base,0,x);pass('V4.3',x,width-x)
  renderer.setScissorTest(false)
 }else pass(active(),0,width)
 dirty=false
}
handle.oninput=()=>{$('slider').style.setProperty('--p',handle.value+'%');dirty=true}
function style(i){
 look=i
 for(const m of Object.values(models)){
  for(const {o,mat} of m.meshes)o.material=focus&&mat.name!==focus?ghost:[mat,clay,wire][i]
 }
 select('look',i)
 dirty=true
}
function stats(){
 $('info').textContent=(mode===2?(base==="V4.2"?"V4.2":base)+'  '+fmt(models[base].tris)+'  /  V4.3  ':'')+fmt(models[active()].tris)+' tri'+fps
}
const dims=[[0,.885,0,1.937,1.14],[0,1.614,.016,.364,.26],[.389,.901,.068,.254,.192],[0,.122,.06,.37,.661],[0,1.697,.002,.249,.267],[0,1.31,0,.66,.76],[0,.583,0,.52,.52],[.305,1.058,.045,.66,.42],[0,1.619,.085,.157,.194]]
const angles=[[0,0],[Math.PI/4,0],[Math.PI/2,0],[Math.PI,0],[.24,-.78],[.22,.7]]
const fov=Math.tan(13*Math.PI/180)
function orbit(target){
 control?.dispose()
 control=new OrbitControls(camera,el)
 control.target.copy(target)
 control.minDistance=.104;control.maxDistance=12
 control.minZoom=.42;control.maxZoom=24;control.zoomSpeed=1.07
 control.autoRotateSpeed=2;control.autoRotate=spinning
 control.addEventListener('change',()=>dirty=true)
 control.addEventListener('start',()=>{$('angle').selectedIndex=6})
 control.update()
}
function place(target,dir,h){
 const aspect=width/height
 perspective.aspect=aspect
 ortho.top=h*.5;ortho.bottom=-h*.5;ortho.right=h*.5*aspect;ortho.left=-ortho.right
 camera.zoom=1
 camera.updateProjectionMatrix()
 camera.position.copy(target).addScaledVector(dir,camera===ortho?4:h/(2*fov))
 if(control?.object!==camera)orbit(target)
 else {control.target.copy(target);control.update()}
 dirty=true
}
function projection(flag){
 if(flag===(camera===ortho))return
 const target=control.target.clone(),dir=camera.position.clone().sub(target)
 const h=camera===ortho?ortho.top*2/ortho.zoom:2*fov*dir.length()
 camera=flag?ortho:perspective
 place(target,dir.normalize(),h)
 activate($('ortho'),flag)
}
function frame(i,yaw=0,elevation=0,scale=1){
 view=i
 const [x,y,z,h,w]=dims[i]
 const dir=new T.Vector3().setFromSphericalCoords(1,Math.PI/2-elevation,yaw)
 place(new T.Vector3(x,y,z),dir,scale*Math.max(h,w*height/width))
 select('cam', [0,1,4,2,3,5].indexOf(i))
 const j=angles.findIndex(([a,e])=>Math.abs(a-yaw)<.01&&Math.abs(e-elevation)<.01)
 $('angle').selectedIndex=j===-1?6:j
 render()
}
function resize(){
 width=stage.clientWidth;height=stage.clientHeight
 if(!width||!height)return
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio))
 renderer.setSize(width,height,false)
 frame(view,control?.getAzimuthalAngle()||0,control?Math.PI/2-control.getPolarAngle():0)
}
function spin(on){
 spinning=control.autoRotate=on
 activate($('spin'),on)
 if(!on){fps='';stats()}
 else $('angle').selectedIndex=6
}
function zoom(f){
 if(camera===ortho){
  camera.zoom=T.MathUtils.clamp(camera.zoom*f,control.minZoom,control.maxZoom)
  camera.updateProjectionMatrix()
 }else camera.position.sub(control.target).multiplyScalar(1/f).add(control.target)
 control.update();dirty=true
}
// Crop within the supplied multi-view plate, without resampling the file.
function reference(i){
 select('refs',i)
 $('refarea').classList.remove('zoomed')
 $('refpic').removeAttribute('style')
 $('refpic').src=$('original').href=i===2?'Source.png':i===1?'Front.webp':'Reference.webp'
}
$('refpic').onclick=()=>{if(!$('refarea').classList.contains('crop'))$('refarea').classList.toggle('zoomed')}
function inspect(){
 const id=active(),data=cost[id],compare=mode===2
 const title=compare?base+'  /  V4.3':id==='V4.3'?'V4.3':id
 const row=(name,value)=>'<div class="line"><span>'+name+'</span><span>'+value+'</span></div>'
 const table=k=>Object.entries(data[k]).map(([n,v])=>row(n, (compare?fmt(cost[base][k][n]||0)+'  /  ':'')+fmt(v))).join('')
 const all=Object.keys({...cost[base].pieces,...cost['V4.3'].pieces}).sort()
 const pieces=compare?all.map(n=>row(n,[cost[base],cost['V4.3']].map(x=>x.pieces[n]?fmt(x.pieces[n]):'—').join(' / '))).join(''):table('pieces')
 $('metrics').innerHTML='<h4>Triangles · '+title+'</h4>'+table('regions')+row('Total',(compare?fmt(cost[base].total)+' / ':'')+fmt(data.total))+
 '<p>Le visage inclut le cou et les oreilles. La V4.3 reprend le maillage MakeHuman HM08.</p><details><summary>Détail par élément</summary>'+pieces+'</details>'+
 '<h4>Matériaux · '+(id==="V4.3"?"V4.3":id)+'</h4><p>Choisis un matériau pour l’isoler. R indique la rugosité. Une carte module la valeur lorsqu’elle est présente.</p><button id="reset">Tout afficher</button><div id="mats"></div>'
 for(const mat of models[id].mats){
  const b=document.createElement('button')
  b.textContent=mat.name+'  ·  R '+mat.roughness.toFixed(2)+(mat.roughnessMap?' × carte':'')+(mat.map?'   ·  '+mat.map.image.width+' px':'')
  b.onclick=()=>{focus=focus===mat.name?'':mat.name;style(0);updateFocus()}
  b.dataset.mat=mat.name
  $('mats').append(b)
 }
 $('reset').onclick=()=>{focus='';style(0);updateFocus()}
 updateFocus()
}
function updateFocus(){
 activate($('reset'),!focus)
 for(let b of $('mats').children)activate(b,b.dataset.mat===focus)
}
function panel(on){
 $('panel').hidden=!on;activate($('details'),on);$('details').setAttribute('aria-expanded',on)
 if(on){if(mode===3)version(1);inspect()}
 else {focus='';style(look)}
}
async function version(i){
 const current=++serial
 if(i!==0&&!models['V4.3']){try{await load('V4.3')}catch(e){displayError(e);return}}
 if((i===0||i===2)&&!models[base]){
  try{await(pending??=load(base))}catch(e){pending=null;displayError(e);return}
 }
 if(current!==serial)return
 msg.textContent=''
 mode=i;focus=''
 $('slider').hidden=mode!==2
 $('photo').hidden=mode!==3
 if(mode===3){panel(false);reference(view===1?2:0)}
 select('version',i);style(look);stats()
 if(!$('panel').hidden)inspect()
 render()
}
$('ortho').onclick=()=>projection(camera!==ortho)
$('spin').onclick=()=>spin(!spinning)
$('angle').onchange=e=>{spin(false)
 const i=e.target.selectedIndex
 if(i===7)frame(6,.22,.07,1.08)
 else if(i===8)frame(7,.85,.04,1.06)
 else if(i===10)frame(8,0)
 else if(i===9)frame(1,2.38)
 else if(i<6)frame(view,...angles[i])}
$('details').onclick=()=>panel($('panel').hidden)
$('close').onclick=()=>panel(false)
clicks('zoom',i=>zoom(i?1/1.26:1.26))
clicks('cam',i=>{spin(false);frame([0,1,4,2,3,5][i],[0,0,.32,1.26,.36,0][i],[0,0,.44,0,.33,0][i])})
clicks('version',version);clicks('refs',reference);clicks('look',i=>{focus='';style(i);if(!$('panel').hidden)updateFocus()})
resize()
if(!runtimeQuery)await version(1)
window.STPCharacterViewer={
 async showRuntime(selection){
  const token=++serial
  const {loadPlayable}=await import('../src/stp-engine/playable')
  const id='runtime:'+selection.actor.id+'@'+selection.actor.version+':'+(selection.pack?.id??'none')
  if(!models[id]){
   const data=await loadPlayable(selection)
   if(token!==serial)return
   if(runtimeKey&&models[runtimeKey]){
    const old=models[runtimeKey];scene.remove(old.root)
    for(const {o} of old.meshes)o.geometry.dispose()
    delete models[runtimeKey]
   }
   mount(id,data,false)
  }
  if(token!==serial)return
  runtimeKey=id;mode=4;focus=''
  msg.textContent='';$('slider').hidden=$('photo').hidden=true
  style(look);stats();render()
  stage.dataset.stpRuntime=selection.actor.id
 }
}
window.dispatchEvent(new Event('stp-character-ready'))
window.lab={frame,style,projection,version,zoom,get tris(){return models[active()].tris},get mode(){return mode},get distance(){return camera===ortho?1/ortho.zoom:control.getDistance()},draw:()=>{if(dirty)render();return el.toDataURL('image/jpeg',.965)}}
if(!clean){
 const query=new URLSearchParams(location.search)
 if(query.get('vue')==='visage'){projection(true);frame(1)}
 if(query.has('profil'))frame(1,Math.PI/2)
 if(query.has('compare'))await version(2)
 new ResizeObserver(resize).observe(stage)
 let last=0,start=0,n=0
 function animate(t){
  if(spinning){
   control.update(Math.min(.06,(t-last)*.001))
   if(!start){start=t;n=0}
   if(++n&&t-start>=1000){fps=' · '+((n-1)*1000/(t-start)).toFixed(1)+' i/s (rAF)';stats();start=t;n=1}
  }else start=0
  last=t
  if(dirty&&models[active()])render()
  requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}
window.lab.hair=on=>{for(const {o} of models[active()].meshes){let a=o;while(a&&!/^0[89]/.test(a.name))a=a.parent;if(a)o.visible=on}dirty=true}
async function loadPortrait(id){
 const parts=['00','01','02']
 const chunks=await Promise.all(parts.map(async i=>{
 const r=await fetch(id.replace('.','')+'.glb.part'+i)
 if(!r.ok)throw Error('Modèle indisponible')
 return r.arrayBuffer()
 }))
 const bytes=await new Blob(chunks).arrayBuffer()
 if(bytes.byteLength!==cost[id].bytes)throw Error('Fichier incomplet')
 return loader.parseAsync(bytes,'')
}
