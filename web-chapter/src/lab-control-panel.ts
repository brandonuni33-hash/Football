import type {StickMode} from './movement-stick'
export type DualSettings={
 kind:StickMode;curve:number;recentre:number
 vitesse:number;acceleration:number;dribble:number;controle:number;endurance:number
 leftSize:number;leftX:number;leftY:number;leftSensitivity:number;leftDead:number
 rightSize:number;rightX:number;rightY:number;rightSensitivity:number;rightDead:number
 actionsSize:number;opacity:number
}
export const dualDefaults:DualSettings={kind:'semi',curve:45,recentre:68,vitesse:50,acceleration:50,dribble:64,controle:64,endurance:50,leftSize:100,leftX:0,leftY:0,leftSensitivity:100,leftDead:6,
 rightSize:100,rightX:0,rightY:0,rightSensitivity:100,rightDead:12,actionsSize:100,opacity:88}
const key='stp:dual-controls:v1'
type Numeric=Exclude<keyof DualSettings,'kind'>
type Spec=[Numeric,string,number,number,string]
const groups:[string,Spec[]][]=[
 ['Déplacement',[['leftSize','Taille',82,115,'%'],['leftX','Vers l’intérieur',0,24,' px'],['leftY','Vers le haut',0,28,' px'],['leftSensitivity','Sensibilité',80,125,'%'],['leftDead','Zone morte',2,14,'%'],['curve','Courbe vitesse',-50,75,'%'],['recentre','Recentrage',0,100,'%']]],
 ['Technique',[['rightSize','Taille',82,115,'%'],['rightX','Vers l’intérieur',0,24,' px'],['rightY','Vers le haut',0,26,' px'],['rightSensitivity','Sensibilité',80,125,'%'],['rightDead','Zone morte',5,24,'%']]],
 ['Attributs (essai)',[['vitesse','Vitesse',1,99,''],['acceleration','Accélération',1,99,''],['dribble','Dribble',1,99,''],['controle','Contrôle',1,99,''],['endurance','Endurance',1,99,'']]],
 ['Interface',[['actionsSize','Taille des boutons',84,112,'%'],['opacity','Opacité',48,100,'%']]]
]
export function loadDual():DualSettings{
 const result={...dualDefaults}
 try{
  const saved=JSON.parse(localStorage.getItem(key)??'{}')??{}
  if(saved.kind==='fixed'||saved.kind==='semi'||saved.kind==='floating')result.kind=saved.kind
  for(const [,rows] of groups)for(const [field,,lo,hi] of rows){
   const value=saved[field];if(Number.isFinite(value))result[field]=Math.min(hi,Math.max(lo,value))
  }
 }catch{}
 return result
}
export function attachDualPanel(pad:HTMLElement,s:DualSettings,changed:()=>void){
 const button=document.createElement('button');button.type='button';button.textContent='Commandes'
 button.id='stp-dual-open';button.setAttribute('aria-expanded','false')
 document.querySelector('.toolbar')?.append(button)
 const panel=document.createElement('aside')
 panel.id='stp-dual-panel';panel.hidden=true;panel.setAttribute('aria-label','Réglages des commandes')
 const header=document.createElement('header'),title=document.createElement('strong'),close=document.createElement('button')
 title.textContent='Commandes tactiles';close.textContent='Fermer';close.type='button';header.append(title,close);panel.append(header)
 const body=document.createElement('div');body.className='dual-options'
 const fields:[Numeric,HTMLInputElement,HTMLOutputElement,string][]=[]
 const apply=()=>{
  const length=(name:string,n:number)=>pad.style.setProperty(name,n+'px')
  pad.style.setProperty('--dual-opacity',String(s.opacity/100))
  pad.style.setProperty('--dual-lsize',String(s.leftSize/100));pad.style.setProperty('--dual-rsize',String(s.rightSize/100))
  pad.style.setProperty('--dual-asize',String(s.actionsSize/100))
  length('--dual-lx',s.leftX);length('--dual-ly',s.leftY);length('--dual-rx',s.rightX);length('--dual-ry',s.rightY)
  changed()
 }
 const persist=()=>{try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
 const mode=document.createElement('select')
 mode.setAttribute('aria-label','Type de joystick gauche')
 for(const [value,name] of [['fixed','Fixe'],['semi','Semi-flottant'],['floating','Flottant']])mode.append(new Option(name,value))
 mode.value=s.kind;mode.onchange=()=>{s.kind=mode.value as StickMode;apply();persist()}
 body.append(mode)
 for(const [name,rows] of groups){
  const fieldset=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=name;fieldset.append(legend)
  for(const [field,label,lo,hi,unit] of rows){
   const row=document.createElement('label'),name=document.createElement('span'),slider=document.createElement('input'),out=document.createElement('output')
   name.textContent=label;slider.type='range';slider.min=String(lo);slider.max=String(hi);slider.value=String(s[field]);slider.dataset.setting=field
   out.textContent=s[field]+unit
   slider.oninput=()=>{s[field]=+slider.value;out.textContent=slider.value+unit;apply()}
   slider.onchange=persist
   fields.push([field,slider,out,unit]);row.append(name,slider,out);fieldset.append(row)
  }
  body.append(fieldset)
 }
 const reset=document.createElement('button');reset.type='button';reset.textContent='Rétablir les réglages'
 reset.onclick=()=>{Object.assign(s,dualDefaults);mode.value=s.kind;for(const [k,i,o,u] of fields){i.value=String(s[k]);o.textContent=s[k]+u}apply();persist()}
 panel.append(body,reset);document.body.append(panel)
 button.onclick=()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden))}
 close.onclick=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');persist()}
 apply()
}
