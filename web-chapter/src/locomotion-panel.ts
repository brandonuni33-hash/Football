import {locomotionDefaults,type LocomotionSettings} from './locomotion-engine'
export type LocoVisuals={ownHeading:boolean;procedural:boolean;ik:boolean}
export type LocoSkin={ik:boolean;floor:boolean}
export const locomotionFields=[
 ['maxSpeed','Vitesse max.',3.5,6.6,.01,' m/s'],
 ['acceleration','Accélération',5,22,.5,' m/s²'],
 ['deceleration','Freinage',7,26,.5,' m/s²'],
 ['inertia','Inertie',.60,1.8,.05,'×'],
 ['rotation','Rotation',.60,1.65,.05,'×'],
 ['curve','Courbe du stick',.70,1.55,.05,'×'],
 ['deadZone','Zone morte',.025,.16,.005,''],
 ['turnBrake','Freinage en virage',0,1,.05,''],
] as const
export function installLocomotionPanel(control:{
 settings:LocomotionSettings;visuals:LocoVisuals;skin:LocoSkin;variant:()=>boolean;
 change:(candidate:boolean)=>void;diagnostics:(on:boolean)=>void;resetPose:()=>void;
}){
 const wrap=document.createElement('aside')
 wrap.id='locomotion-panel';wrap.setAttribute('aria-label','Réglages de locomotion');wrap.hidden=true
 wrap.innerHTML='<div class="loco-panel-head"><strong>Locomotion Lab</strong><button type="button" id="loco-close">Fermer</button></div><div class="loco-scroll"><label class="loco-mode">Comparaison <select id="loco-variant"><option value="b">B · Candidat</option><option value="a">A · Contrôles d’origine</option></select></label><div id="loco-sliders"></div><details><summary>Isoler les corrections de pose</summary><div id="loco-layers"></div></details><label class="loco-check"><input id="loco-diag-toggle" type="checkbox"> Diagnostics</label><button type="button" id="loco-defaults">Réinitialiser les paramètres</button></div>'
 document.body.append(wrap)
 const output=document.createElement('output')
 output.id='loco-diagnostics';output.hidden=true;output.setAttribute('aria-label','Diagnostic locomotion')
 document.body.append(output)
 const button=document.createElement('button')
 button.id='loco-config';button.type='button';button.textContent='Réglages'
 button.setAttribute('aria-controls',wrap.id);button.setAttribute('aria-expanded','false')
 document.getElementById('reset')!.before(button)
 const $=<E extends HTMLElement>(id:string)=>wrap.querySelector<E>('#'+id)!
 const setOpen=(on:boolean)=>{wrap.hidden=!on;button.setAttribute('aria-expanded',String(on))}
 button.onclick=()=>setOpen(wrap.hidden);$('loco-close').onclick=()=>setOpen(false)
 const select=$<HTMLSelectElement>('loco-variant'),sliders=$<HTMLDivElement>('loco-sliders')
 const syncVariant=()=>{select.value=control.variant()?'b':'a';sliders.inert=!control.variant()}
 select.onchange=()=>{control.change(select.value==='b');syncVariant()}
 syncVariant()
 const updates:(()=>void)[]=[]
 for(const [key,name,min,max,step,unit] of locomotionFields){
  const row=document.createElement('label')
  row.className='loco-slider'
  const title=document.createElement('span'),input=document.createElement('input'),read=document.createElement('output')
  title.textContent=name;input.type='range';input.min=String(min);input.max=String(max);input.step=String(step)
  input.id='loco-'+key;read.htmlFor=input.id
  const display=()=>{const v=control.settings[key];input.value=String(v)
   read.textContent=(key==='deadZone'||key==='turnBrake'?Math.round(v*1000)/10+' %':String(v)+unit).replace('.',',')}
  input.oninput=()=>{control.settings[key]=input.valueAsNumber;display()}
  display();updates.push(display);row.append(title,input,read);sliders.append(row)
 }
 const toggle=(id:string,name:string,get:()=>boolean,set:(on:boolean)=>void)=>{
  const label=document.createElement('label'),input=document.createElement('input')
  label.className='loco-check';input.id=id;input.type='checkbox';input.checked=get()
  input.onchange=()=>{set(input.checked);control.resetPose()}
  updates.push(()=>{input.checked=get()})
  label.append(input,document.createTextNode(name));$('loco-layers').append(label)
 }
 toggle('loco-proc','Posture procédurale',()=>control.visuals.procedural,on=>control.visuals.procedural=on)
 toggle('loco-ik','IK des appuis',()=>control.visuals.ik,on=>control.visuals.ik=on)
 toggle('loco-astra-ik','IK du rig visible',()=>control.skin.ik,on=>control.skin.ik=on)
 toggle('loco-floor','Correction de la semelle',()=>control.skin.floor,on=>control.skin.floor=on)
 const diag=$<HTMLInputElement>('loco-diag-toggle')
 const setDiag=(on:boolean)=>{diag.checked=on;output.hidden=!on;control.diagnostics(on)}
 diag.onchange=()=>setDiag(diag.checked)
 $('loco-defaults').onclick=()=>{
  Object.assign(control.settings,locomotionDefaults);control.visuals.ik=control.visuals.procedural=control.skin.ik=control.skin.floor=true
  updates.forEach(fn=>fn());control.resetPose()
 }
 return {output,setDiag}
}
