import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {catalog,layout} from './catalog.mjs';
const $=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.1,1500);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping; $('view').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2-.015;controls.minDistance=3;controls.maxDistance=650;
const ambient=new T.HemisphereLight(0xe4efff,0x555044,2),sun=new T.DirectionalLight(0xffefd6,3);sun.position.set(-80,120,60);scene.add(ambient,sun);
let model=null,current=null;
const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.88});
for(const p of catalog){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('preset').append(o);}
function resize(){const v=$('view');renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/Math.max(1,v.clientHeight);camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe($('view'));resize();
function lighting(){const mode=$('light').value;scene.background=new T.Color(mode==='night'?0x15233c:mode==='dusk'?0xdba48a:0xb6d0df);ambient.intensity=mode==='night'?.85:2;sun.intensity=mode==='night'?1.5:3;sun.color.set(mode==='dusk'?0xffb277:mode==='night'?0xc5ddff:0xffefd6);}
function position(){const s=Math.max(current.length,current.width),mode=$('camera').value;controls.target.set(0,mode==='pitch'?1:0,0);if(mode==='pitch')camera.position.set(-s*.36,2.1,current.width/2-1);else if(mode==='stand')camera.position.set(s*.15,12,current.width/2+12);else camera.position.set(s*1.35,s*1.2,s*1.45);controls.update();}
function build(reset=false){try{const p={...catalog.find(x=>x.id===$('preset').value),length:Number($('length').value),width:Number($('width').value),color:$('color').value};const parts=layout(p);const next=new T.InstancedMesh(geo,mat,parts.length);const obj=new T.Object3D();parts.forEach((b,i)=>{obj.position.set(b.x,b.y,b.z);obj.scale.set(b.w,b.h,b.d);obj.rotation.set(0,b.angle,0);obj.updateMatrix();next.setMatrixAt(i,obj.matrix);next.setColorAt(i,new T.Color(b.color));});next.computeBoundingSphere();if(model){scene.remove(model);model.dispose();}model=next;scene.add(model);current=p;lighting();if(reset)position();$('stats').textContent=p.name+'\nTerrain : '+p.length+' × '+p.width+' m\nCapacité de référence : '+(p.capacity??'non vérifiée')+'\nInstances : '+parts.length.toLocaleString('fr-FR')+'\nTriangles théoriques : '+(parts.length*12).toLocaleString('fr-FR')+'\nModèle procédural, non relevé architectural.';$('error').textContent='';}catch(e){$('error').textContent=e.message;}}
function select(){const p=catalog.find(x=>x.id===$('preset').value);$('length').value=p.length;$('width').value=p.width;$('color').value=p.color;build(true);}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click();}
$('preset').onchange=select;$('apply').onclick=()=>build();$('light').onchange=lighting;$('camera').onchange=position;
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,preset:current,geometry:layout(current)},null,2)],{type:'application/json'}));download(url,current.id+'.json');setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('shot').onclick=()=>{renderer.render(scene,camera);download(renderer.domElement.toDataURL('image/png'),current.id+'.png');};
select();renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
