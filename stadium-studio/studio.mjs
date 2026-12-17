import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {catalog,validate} from './catalog.mjs';
import {environment,spec,pitchContract,profiles,dispose} from './production.mjs';
import {isArenaStudy,arenaDimensions} from './arena-art.mjs';
import {updateArenaSeating} from './arena-seating.mjs';
import {authoredGrounds,acquireGroundAssets,groundSky,tuneGroundSky} from './grounds-art.mjs';
import {createOriginalCity,ORIGINAL_CITY} from './original-city.mjs';
const $=id=>document.getElementById(id);
const presets=[...catalog.map(p=>p.id==='city'?{...p,width:16.2,name:'City original · Les Bleuets',time:'dusk'}:p),
 {id:'street', name:'Rue des Forges',length:29,width:17,tiers:0,rows:0,roof:'open',surface:'asphalt',color:'#656d69'},
 {id:'gravel',name:'Le Stabilisé des Pins',length:55,width:34,tiers:0,rows:0,roof:'open',surface:'gravel',setting:'rural',color:'#9b896f'},
 {id:'synthetic',name:'Terrain des Docks',length:64,width:42,tiers:0,rows:0,roof:'open',surface:'synthetic',color:'#34775c'},
 {id:'complex',name:'Complexe des Rives',length:90,width:58,tiers:1,rows:4,roof:'open',stands:1,setting:'rural',surface:'synthetic',color:'#69825c'},
 {id:'semipro',name:'Stade des Fonderies',length:101,width:65,tiers:1,rows:10,roof:'side',stands:2,material:'brick',surface:'grass',color:'#b46d48'},
 {id:'division2',name:'Stade du Canal',length:104,width:66,tiers:1,rows:18,roof:'ring',gap:5,form:'straight',surface:'grass',color:'#35606a'},
 {id:'division1',name:'Parc des Falaises',length:105,width:68,tiers:2,rows:21,roof:'ring',gap:7,form:'rounded',surface:'grass',color:'#546d66'},
 {id:'europe',name:'Arène des Brumes',length:105,width:68,tiers:2,rows:23,roof:'wave',gap:6,form:'rounded',surface:'grass',color:'#396886'},
 {id:'international',name:'Arena Horizon',length:105,width:68,tiers:3,rows:21,roof:'ring',gap:8,form:'oval',surface:'grass',color:'#734862'}];
for(const p of presets)$('preset').add(new Option(p.name,p.id));
const viewQuery=new URLSearchParams(location.search);
if(presets.some(p=>p.id===viewQuery.get('terrain')))$('preset').value=viewQuery.get('terrain');
if(Array.from($('camera').options).some(o=>o.value===viewQuery.get('cam')))$('camera').value=viewQuery.get('cam');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.36,1300);
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'default'});}
catch{
 try {renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});}
 catch{
  const fallback=$('fallback'),preset=$('preset').value, authored=authoredGrounds.has(preset)||isArenaStudy(preset);
  if(authored){
   fallback.src=import.meta.env.BASE_URL+'grounds-preview/'+preset+'.jpg';fallback.alt='Aperçu du terrain : '+$('preset').selectedOptions[0].textContent;
  }
  $('error').textContent='WebGL 2 non disponible dans ce navigateur. Voici un aperçu du terrain.';
  fallback.hidden=false;document.querySelectorAll('aside input,aside select,aside button').forEach(e=>{e.disabled=true;});
 }
}
if(renderer) start();
function start(){
renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; $('view').prepend(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true;controls.maxPolarAngle=Math.PI/2-.012;controls.minDistance=2;controls.maxDistance=650;
const ambient=new T.HemisphereLight(0xdce9fa,0x6a6153,2),sun=new T.DirectionalLight(0xffefd6,3),fill=new T.DirectionalLight(0xc0ddff,.4);sun.position.set(-80,120,60);fill.position.set(45,30,-80);scene.add(ambient,sun,fill);
const framedSky=groundSky();scene.add(framedSky);
let active=null,city=null,current=null,stamp=0,frames=[],stampAt=0,last=0,lastDraw=0,rebuildTimer,needsRender=true,activeUntil=0,seatInfo={near:0,total:0};
function renderView(){
 framedSky.position.copy(camera.position);
 seatInfo=updateArenaSeating(active,camera);
 renderer.render(scene,camera);
}
const initialDetail=matchMedia('(max-width: 700px), (pointer: coarse)').matches?'low':'medium';
controls.addEventListener('change',()=>{needsRender=true;activeUntil=performance.now()+360;});
const numeric=['length','width','tiers','stands','rows','gap','rake','height','fill'], choices=['color','roof','surface','form','material','setting','weather','detail'];
const cityLocked=['length','width','tiers','stands','rows','gap','rake','height','color','roof','surface','form','material','setting','fill'];
const noRoof=p=>p.tiers===0;
function resize(){const v=$('view');renderer.setSize(v.clientWidth,Math.max(1,v.clientHeight),false);camera.aspect=v.clientWidth/Math.max(1,v.clientHeight);camera.updateProjectionMatrix();needsRender=true;}
new ResizeObserver(resize).observe($('view'));
function lighting(){
 const mode=$('light').value,weather=$('weather').value,canonical=city&&mode==='dusk'&&weather==='clear';
 if(city){if(city.sky)city.sky.visible=!!canonical;for(const light of city.lights) light.visible=!!canonical;}
 const night=mode==='night',dusk=mode==='dusk',wet=weather==='rain',fog=weather==='mist',bg=night?0x101c30:fog?0xb7c5c6:wet?0x8397ab:dusk?0xe7ac88:0xadc9dc;
 scene.background=canonical?city.background:new T.Color(bg);scene.fog=canonical?city.fog:new T.FogExp2(bg,fog?.016:wet?.006:night?.0026:.0015);
 const art=authoredGrounds.has(current?.id),arena=isArenaStudy(current?.id);framedSky.visible=art||arena;
 if(art||arena){scene.fog=tuneGroundSky(framedSky,mode,weather);scene.background=scene.fog.color;}
 sun.position.set(-80,art?71:120,art?-71:60);
 const scale=wet||fog?.48:1;ambient.intensity=canonical?0:(night?1.05:1.75)*scale;sun.intensity=canonical?0:(night?0.68:dusk?2.45:3)*scale;fill.intensity=canonical?0:night?1.5:.55;sun.color.set(dusk?0xffba83:night?0xaac6ff:0xfff0d7);
 if(art){ambient.color.set(night?0x9ab3da:0xd9e8ef);ambient.groundColor.set(0xa6a090);ambient.intensity*=.91;sun.intensity*=.87;}
 else {ambient.color.set(0xdce9fa);ambient.groundColor.set(0x6a6153);}
 if(arena){
  ambient.color.set(night?0x9cadcb:0xe9f0f3);ambient.groundColor.set(night?0x637084:0xa09d91);
  ambient.intensity=night?.70:wet?.95:1.55;
  sun.intensity=night?2.45:wet?1.05:2.55;sun.color.set(night?0xe9f3ff:dusk?0xffd0a6:0xfff1de);
  sun.position.set(night?-12:-80,night?108:95,night?35:-53);
  fill.intensity=night?.95:.85;
  if(!fog&&!wet){scene.fog.density=night?.0019:.00145;}
 }
}
function position(){
 if(!current)return;const p=current,art=authoredGrounds.has(p.id),arena=isArenaStudy(p.id)&&p.tiers>0,X=p.length/2,Z=p.width/2,S=Math.max(p.length,p.width),mode=$('camera').value,g=p.gap,H=p.tiers*p.rows*.84*Math.tan(p.rake*Math.PI/180)*p.height;
 const outer=g+p.tiers*(p.rows*.84+1.8)+5, framing=Math.max(1,1.1/camera.aspect);
 const C={
  overview:[[S*(city?1.12:art?.86:1.04)*framing,(S*(city?1.03:art?.83:.95)+H)*framing,S*(city?1.10:art?1.04:1.08)*framing],[art?1:0,Math.min(7,H*.1),art?-4:0]],
  exterior:art?[[X*.74-13,5.5,Z+g+Math.max(6,p.rows*.84+3)+25*framing],[X*.74-1,2.6,Z+g+Math.max(6,p.rows*.84+3)+7.1]]:[[(X+outer)*.88,Math.max(city?8:3,H*.46),Z+outer+Math.max(18,S*.50)*framing],[0,Math.min(H*.55,21),0]],
  pitch:[[-X*.58,art?2.45:1.75,Z*.8],[X*.32,art?3:1,art?-Z*.42:0]],
  stand:[[X*.12,art?Math.max(3.7,3+H*.53):Math.max(3,3+H*.44),Z+g+(art?.4:Math.max(1.7,p.rows*.84*.52))],[0,1,0]],
  tunnel:[[0,1.59,Z+g+(p.tiers?2.45:.25)],[0,1.25,-1]],
  gameplay:[[-X*.22,Math.max(8,S*.2),Z*.70+g*.3],[X*.13,.5,0]],
  behind:[[-X-g*.48,Math.max(3,S*.09),Z*.24],[X*.25,1,0]]
 };
 if(arena){
  const A=arenaDimensions(p),f=Math.max(1,.99/camera.aspect),arch=p.id==='london',ox=A.outerX,oz=A.outerZ;
  C.overview=[[ox*1.77*f,(Math.max(98,A.topY+72)+(arch?12:0))*f,oz*(arch?-2.07:1.89)*f],[0,A.topY*.38,0]];
  C.exterior=[[ox*.89,Math.max(13,A.topY*.57)+(arch?11:0),oz*(arch?-3.00:2.62)*f],[0,A.topY*(arch?.94:.47),0]];
  C.pitch=[[-X*.87,2.07,Z*.72],[X*.39,7.0,-Z*.58]];
  C.stand=[[-X*.55,Math.max(8.7,2.1+A.levels[0].rise*13),Z+g+9.4],[X*.25,4.0,-Z*.68]];
  C.tunnel=[[0,1.56,Z+g+2.10],[0,2.20,-10]];
  C.gameplay=[[-X*.57,Math.max(10,Z*.40),Z*.94],[X*.21,4.4,-Z*.47]];
  C.behind=[[-X-1.6,4.1,Z*.15],[X*.27,6.4,0]];
  C.seats=[[-X*.54,2.52,Z+g+1.83],[-X*.54+6.6,4.58,Z+g+8.9]];
  if(p.id==='dortmund'){
   C.seats=[[-X-g-2.28,2.9,Z*.15],[-X-g-9.85,5.25,Z*.15-6.1]];
   C.pitch=[[X*.82,2.38,Z*.62],[-X*.81,9.0,-Z*.17]];
   C.gameplay=[[X*.53,Math.max(11,Z*.43),Z*.94],[-X*.35,5.1,-Z*.27]];
   C.stand=[[X*.38,Math.max(8.7,2.1+A.levels[0].rise*13),Z+g+9.4],[-X*.70,6.1,-Z*.24]];
  }
 }
 camera.fov=arena?(mode==='overview'?51:mode==='exterior'?49:mode==='gameplay'?56:57):49;camera.updateProjectionMatrix();
 const [from,to]=C[mode]??(mode==='seats'?C.stand:C.overview); camera.position.set(...from);framedSky.position.copy(camera.position);controls.target.set(...to);controls.update();
}
function showStats(){
 if(!current||!active)return;
 const info=renderer.info.render, med=frames.length?([...frames].sort((a,b)=>a-b)[Math.floor(frames.length/2)]):0;
 $('stats').textContent=current.name+'\n'+current.length+' × '+current.width+' m · '+pitchContract(current).format+'\n'+(current.tiers?'Jauge indicative : ~'+Math.round(current.tiers*current.rows*current.stands*(current.length+current.width)/2/.54*.78).toLocaleString('fr-FR')+' places géométriques\n':'')+info.calls+' appels de rendu · '+info.triangles.toLocaleString('fr-FR')+' triangles affichés\n'+(med?'~'+Math.round(1000/med)+' i/s pendant le mouvement':'Cadence mesurée pendant la navigation')+' · '+$('view').dataset.loadMs+' ms génération + premier rendu';
}
function read(){
 const raw=presets.find(p=>p.id===$('preset').value), p=spec({...raw,...Object.fromEntries(numeric.map(id=>[id, Number($(id).value)])),...Object.fromEntries(choices.map(id=>[id,$(id).value])),time:$('light').value});
 if(p.stands===0||p.tiers===0||p.rows===0){p.tiers=0;p.rows=0;p.stands=0;}
 return validate(p);
}
async function build(reset=false){
 const token=++stamp; stampAt=performance.now(); frames=[]; $('error').textContent=''; $('view').setAttribute('aria-busy','true');
 let next, source;
 try{
  const p=read();
  if(p.id==='city'){if(city&&active===city.group){source=city;next=active;}else {source=await createOriginalCity();next=source.group;}}
  else {const assets=authoredGrounds.has(p.id)?await acquireGroundAssets():{};if(token!==stamp)return;next=environment(p,assets);}
  if(token!==stamp){if(source&&source!==city)source.dispose();else if(next&&next!==active)dispose(next);return;}
  if(active&&active!==next){scene.remove(active);if(city)city.dispose();else dispose(active);}
  if(next!==active)scene.add(next);
  active=next;city=source??null;current=p;renderer.setPixelRatio(Math.min(devicePixelRatio,profiles[p.detail].dpr));resize();lighting();if(reset)position();
  renderView();$('view').dataset.ready=p.id; $('view').dataset.loadMs=String(Math.round(performance.now()-stampAt));showStats();
 }catch(e){if(token===stamp)$('error').textContent=e.message;}finally{if(token===stamp)$('view').setAttribute('aria-busy','false');}
}
function select(overrides={}){
 const selected=$('preset').value;
 const isArena=isArenaStudy(selected);
 const seatsOption=$('camera').querySelector('[value=seats]');
 if(seatsOption){seatsOption.hidden=!isArena;seatsOption.disabled=!isArena;}
 if(!isArena&&$('camera').value==='seats')$('camera').value='overview';
 const p=spec({fill:isArena?78:undefined,gap:selected==='buenosaires'?3.4:undefined,time:isArena?(['bordeaux','barcelona','buenosaires'].includes(selected)?'dusk':'night'):authoredGrounds.has(selected)?'dusk':undefined,detail:current?.detail??initialDetail,...presets.find(p=>p.id===$('preset').value),...overrides});
 for(const id of [...numeric,...choices]){$(id).value=p[id]; $(id).disabled=p.id==='city'&&cityLocked.includes(id);}
 $('light').value=p.time;return build(true);
}
function download(data,name,type){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3500);}
function contract(){const res=pitchContract(current);if(city){for(const g of res.goals){g.width=ORIGINAL_CITY.goalWidth??4.46;g.height=2;}res.spawn.tunnel=null;}return res;}
function data(){return {schema:'street-to-pro/environment',version:2,preset:current,gameplay:contract()};}
$('preset').onchange=()=>select();$('camera').onchange=()=>{position();if(active){renderView();showStats();}};
$('apply').onclick=()=>build(true);$('light').onchange=()=>build();$('weather').onchange=()=>build();$('detail').onchange=()=>build();
for(const id of [...numeric,...choices.filter(x=>!['detail','weather'].includes(x))]){
 $(id).addEventListener('change',()=>{clearTimeout(rebuildTimer);rebuildTimer=setTimeout(()=>build(),90);});
}
$('export').onclick=()=>{if(current) download(JSON.stringify(data(),null,2),current.id+'.json','application/json');};
$('glb').onclick=async()=>{if(!current)return; const button=$('glb');button.disabled=true;const snapshot=active.clone(true), name=current.id;
 snapshot.traverse(o=>{if(o.userData.ephemeralSeatBlock)o.visible=false;});
 try{const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');const packed=await new GLTFExporter().parseAsync(snapshot,{binary:true,onlyVisible:true,maxTextureSize:1024});download(packed,name+'.glb','model/gltf-binary');}
 catch(e){$('error').textContent='Export GLB : '+e.message;}finally{button.disabled=false;}
};
$('shot').onclick=()=>{if(!current)return;renderView();renderer.domElement.toBlob(blob=>{if(blob)download(blob,current.id+'-'+$('camera').value+'.png','image/png');});};
$('save').onclick=()=>{if(!current)return;try{localStorage.setItem('stp-stadium-library',JSON.stringify(data()));$('notice').textContent='Variante sauvegardée sur cet appareil.';}catch{$('notice').textContent='Stockage local indisponible.';}};
$('restore').onclick=()=>{try{const entry=JSON.parse(localStorage.getItem('stp-stadium-library')??'null');if(!entry){$('notice').textContent='Aucune variante sauvegardée.';return;}$('preset').value=entry.preset.id;select(entry.preset);$('notice').textContent='Variante restaurée.';}catch{$('notice').textContent='Variante incompatible.';}};
$('compare').onclick=()=>{if(!current)return;const a=$('compare-shot');if(!a.hidden){a.hidden=true;return;}renderView();a.src=renderer.domElement.toDataURL();a.alt='Vue figée : '+current.name;a.hidden=false;};
Object.defineProperty(window,'__STP_STADIUM__',{value:{snapshot:()=>current&&{...data(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles},fpsSamplesMs:[...frames],renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER),loadMs:Number($('view').dataset.loadMs),seating:seatInfo,size:[renderer.domElement.width,renderer.domElement.height]}}});
const firstParams={};
const initialCrowd=viewQuery.get('public');
const initialLight=viewQuery.get('eclairage');
if(viewQuery.has('public')&&initialCrowd!==''&&Number.isFinite(Number(initialCrowd)))firstParams.fill=Math.min(100,Math.max(0,Number(initialCrowd)));
if(['day','dusk','night'].includes(initialLight))firstParams.time=initialLight;
select(firstParams);renderer.setAnimationLoop(time=>{
 const delay=current?.detail==='low'?32:15;
 if(!current||time-lastDraw<delay)return;
 const moved=controls.update();
 if(!moved&&!needsRender&&time>activeUntil){last=0;return;}
 needsRender=false;
 renderView();
 if(last&&time-last<500){frames.push(time-last);if(frames.length>120)frames.shift();}
 last=time;lastDraw=time;showStats();
});
}
