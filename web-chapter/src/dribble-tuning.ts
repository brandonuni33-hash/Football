import * as T from 'three'
import {adaptiveDefaults,type DribbleSettings} from './adaptive-dribble'
import type {LimbColliders} from './limb-colliders'
import {BALL_RADIUS} from './contact-target'

type Slider=[keyof DribbleSettings,string,number,number,number,string?]
const sliders:Slider[]=[
 ['dead','Zone neutre',.05,.17,.01],['micro','Seuil micro-appuis',.20,.40,.01],
 ['close','Seuil conduite serrée',.44,.72,.01],['dynamic','Seuil conduite dynamique',.75,.95,.01],
 ['sensitivity','Sensibilité du joystick',.72,1.35,.01],['finesse','Intensité du Toucher fin',.50,1.35,.05],
 ['fineSteps','Rythme Toucher fin',3,4,1,'appuis/s'],
 ['cadence','Fréquence des appuis',.65,1.40,.05],['strideMin','Foulée minimale',.17,.60,.01,'m'],
 ['strideMax','Foulée maximale',.85,2.50,.05,'m'],['pelvis','Rotation du bassin',.60,1.40,.05],
 ['torso','Rotation du torse',.50,1.50,.05],['inertia','Inertie',.60,1.50,.05],
 ['accel','Accélération',.65,1.40,.05],['decel','Décélération',.65,1.40,.05],
 ['distance','Distance des touches',.65,1.45,.05],['power','Puissance des touches',.72,1.35,.01],
 ['feintReach','Amplitude de la feinte d’épaule',.55,1.30,.05],['feintSnap','Vivacité de l’épaule',.65,1.40,.05],
 ['appuiDead','Seuil appuis sur place',.04,.17,.01],['appuiFull','Seuil appuis en déplacement',.22,.47,.01],
 ['appuiEnd','Fin des micro-appuis',.50,.75,.01],['appuiLift','Hauteur de levée du pied',.025,.075,.001,'m'],
 ['bodyPace','Allure sous Toucher fin',.62,1,.01],['bodySteps','Cadence corps libre',.85,1.45,.01],
 ['bodySway','Transfert de poids',.35,1.45,.05],['bodyResponse','Réponse du corps',.65,1.50,.05],
 ['rolling','Freinage du ballon',.65,1.45,.05],['friction','Frottement',0,.30,.01],
 ['restitution','Rebond',.10,.75,.01],
]
export function installDribblePanel(enabled:boolean,s:DribbleSettings,receive:{window:number},debug:ReturnType<typeof createDribbleDebug>,physics:()=>void){
 const btn=document.querySelector<HTMLButtonElement>('#dribble-tune')!,panel=document.querySelector<HTMLElement>('#dribble-config')!
 btn.hidden=!enabled
 if(!enabled)return
 panel.innerHTML='<header><strong>Conduite adaptative</strong><button type="button" data-close>Fermer</button></header>'+
   '<div class="tune-body"><div class="tune-top"><label><input id="dribble-debug" type="checkbox"> Affichage technique</label>'+
   (new URLSearchParams(location.search).get('body')==='v1.1'?'<a href="?body=v1.2">Revenir à la V1.2</a>':'<a href="?body=v1.1">Comparer à la V1.1</a>')+
   (new URLSearchParams(location.search).get('micro')==='v1.2'?'<a href="?micro=v1.3">Revenir aux appuis V1.3</a>':'<a href="?micro=v1.2">Comparer les appuis V1.2</a>')+
   (new URLSearchParams(location.search).get('feinte')==='v1.3'?'<a href="?feinte=v1.4">Revenir aux feintes V1.4</a>':'<a href="?feinte=v1.3">Comparer la feinte V1.3</a>')+
   (new URLSearchParams(location.search).get('virage')==='v1.4'?'<a href="?virage=v1.5">Revenir aux appuis V1.5</a>':'<a href="?virage=v1.4">Comparer les virages V1.4</a>')+
   (new URLSearchParams(location.search).get('yanis')==='v1.5'?'<a href="?yanis=v1.6">Revenir à Yanis V1.6</a>':'<a href="?yanis=v1.5">Comparer à la V1.5</a>')+
   (new URLSearchParams(location.search).get('pivot')==='v1.6'?'<a href="?pivot=v1.7">Revenir aux pivots V1.7</a>':'<a href="?pivot=v1.6">Comparer les pivots V1.6</a>')+
   (new URLSearchParams(location.search).get('drills')==='v1.7'?'<a href="?drills=v2">Revenir au Lab V2</a>':'<a href="?drills=v1.7">Comparer la conduite V1.7</a>')+
   '<a href="?dribble=v6">Comparer à la V6</a><button type="button" data-reset>Réinitialiser</button></div>'+
   '<label class="tune-row"><span>Pied faible</span><input id="tune-weakfoot" type="range" min="1" max="99" step="1" value="67"><output for="tune-weakfoot">67/99</output></label>'+
   '<p class="tune-note">Le bouton « Pied fort » choisit le pied de conduite. La note du pied faible règle son aisance, sans inverser le pied préféré.</p>'+
   sliders.map(([id,label,min,max,step])=>`<label class="tune-row"><span>${label}</span><input id="tune-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${s[id]}"><output for="tune-${id}"></output></label>`).join('')+
   '<label class="tune-row"><span>Fenêtre de contrôle</span><input id="tune-window" type="range" min="90" max="260" step="10" value="180"><output for="tune-window">180 ms</output></label>'+
   '<p class="tune-note">Technique : cyan = volumes de collision · jaune = pied(s) en appui · rose = dernier contact · orange = trajectoire récente du ballon.</p></div>'
 const bind=(show:boolean)=>{panel.hidden=!show;btn.setAttribute('aria-expanded',String(show))}
 btn.onclick=()=>bind(panel.hidden)
 panel.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>bind(false)
 panel.querySelector<HTMLInputElement>('#dribble-debug')!.onchange=e=>debug.toggle((e.currentTarget as HTMLInputElement).checked)
 const callbacks:(()=>void)[]=[]
 for(const [id,, , , ,unit] of sliders){
  const el=panel.querySelector<HTMLInputElement>('#tune-'+id)!,out=el.nextElementSibling!
  const apply=()=>{s[id]=Number(el.value);out.textContent=el.value.replace('.',',')+(unit?' '+unit:'');physics()}
  el.oninput=apply;apply()
  callbacks.push(()=>{el.value=String(adaptiveDefaults[id]);apply()})
 }
 const input=panel.querySelector<HTMLInputElement>('#tune-window')!,out=input.nextElementSibling!
 const feed=document.querySelector<HTMLInputElement>('#feed-window')!
 const applyWindow=()=>{receive.window=Number(input.value)/1000;out.textContent=input.value+' ms';feed.value=input.value;document.querySelector('#feed-window-value')!.textContent=out.textContent}
 input.oninput=applyWindow
 feed.addEventListener('input',()=>{input.value=feed.value;out.textContent=feed.value+' ms'})
 panel.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=()=>{callbacks.forEach(f=>f());input.value='180';applyWindow()}
}
export function createDribbleDebug(scene:T.Scene){
 let nodes:T.Mesh[]|undefined
 const trace=new Float32Array(64*3),translation=new T.Vector3(),position=new T.Vector3()
 const layer=new T.Group();layer.visible=false;layer.name='Debug conduite';scene.add(layer)
 const wire=new T.MeshBasicMaterial({color:0x66e9ff,wireframe:true,depthTest:false,transparent:true,opacity:.58})
 const path=new T.BufferGeometry()
 const attribute=new T.BufferAttribute(trace,3).setUsage(T.DynamicDrawUsage);path.setAttribute('position',attribute);path.setDrawRange(0,0)
 const line=new T.Line(path,new T.LineBasicMaterial({color:0xff9742,depthTest:false}));line.frustumCulled=false;line.renderOrder=8;layer.add(line)
 const ballMesh=new T.Mesh(new T.SphereGeometry(BALL_RADIUS,12,8),wire);layer.add(ballMesh)
 const marker=(color:number,r:number)=>{const o=new T.Mesh(new T.SphereGeometry(r,12,6),new T.MeshBasicMaterial({color,depthTest:false}));o.renderOrder=9;layer.add(o);return o}
 const feet=[marker(0xffe969,.034),marker(0xffe969,.034)],last=marker(0xff58ae,.038)
 let count=0,tick=0,age=0
 const reset=()=>{count=tick=age=0;last.visible=false;feet.forEach(f=>f.visible=false);path.setDrawRange(0,0)}
 reset()
 return {get visible(){return layer.visible},reset,toggle(on:boolean){layer.visible=on;if(on)reset()},
  sample(ball:{x:number;y:number;z:number},limbs:LimbColliders,joints:T.Object3D[],support:1|-1|0,contact:boolean,at:T.Vector3){
   if(!nodes)nodes=limbs.colliders.map(({part,shape})=>{
    const d=shape.halfExtents(),b=part==='boot'?shape.roundRadius():0,r=part==='boot'?0:shape.radius()
    const o=new T.Mesh(part==='boot'?new T.BoxGeometry((d.x+b)*2,(d.y+b)*2,(d.z+b)*2):new T.CapsuleGeometry(r,shape.halfHeight()*2,4,8),wire)
    o.renderOrder=8;layer.add(o);return o
   })
   limbs.colliders.forEach(({body},i)=>{
    const t=body.translation(),q=body.rotation();nodes![i].position.set(t.x,t.y,t.z);nodes![i].quaternion.set(q.x,q.y,q.z,q.w)
   })
   ballMesh.position.set(ball.x,ball.y,ball.z)
   feet.forEach((f,i)=>{f.visible=support===(i===0?1:-1);if(f.visible){joints[i].getWorldPosition(position);f.position.copy(position);f.position.y=.045}})
   if(contact){last.position.copy(at);age=27}
   last.visible=age-->0
   if(++tick%3===0){
    if(count===64)trace.copyWithin(0,3)
    else count++
    translation.copy(ballMesh.position).toArray(trace,(count-1)*3)
    attribute.needsUpdate=true;path.setDrawRange(0,count)
   }
  },
 }
}
