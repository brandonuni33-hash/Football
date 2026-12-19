import type {Player} from './sim'
import type {GripBall} from './ball-actions'
import './city-hud.css'
export class CityHud {
 private el=document.createElement('section')
 private mapCtx:CanvasRenderingContext2D
 private second=-1
 private home=-1
 private away=-1
 private possession=''
 private lastDraw=-Infinity
 private modal:HTMLElement
 private banner:HTMLElement
 private board:HTMLElement
 private clock:HTMLElement
 private label:HTMLElement
 constructor(play:()=>void,pause:()=>void){
  document.title='Street to Pro · City 3v3'
  const root=this.el
  root.id='city'
  root.innerHTML=`
   <div id="city-score"><b>BLEUS</b><strong>0 – 0</strong><b>ROUGES</b><time>03:00</time></div>
   <div id="city-phase"></div><button id="city-pause" aria-label="Pause">Ⅱ</button>
   <canvas width="224" height="114" aria-label="Positions sur le terrain"></canvas>
   <div id="city-event" role="status" hidden></div>
   <div id="city-overlay"><div><small>STREET TO PRO &nbsp; / &nbsp; CITY</small>
    <h1>3 contre 3</h1><p>Tu joues Yanis avec les Bleus. Attaque vers la droite →<br>3 joueurs de champ et 1 gardien par équipe.<br>3 minutes ou 3 buts pour gagner.<br>Attaque : Passe, Tir, Centre et stick technique.<br>Défense : maintiens Frein pour contenir, double appui sur Tacle pour glisser.</p>
    <button id="city-start">Coup d’envoi</button>
    <nav><a>Dribble Lab</a><a>Studio</a></nav></div></div>`
  this.modal=root.querySelector('#city-overlay')!
  this.banner=root.querySelector('#city-event')!
  this.board=root.querySelector('strong')!
  this.clock=root.querySelector('time')!
  this.label=root.querySelector('#city-phase')!
  this.mapCtx=root.querySelector('canvas')!.getContext('2d')!
  const q=new URLSearchParams(location.search);q.delete('match');q.delete('test')
  root.querySelectorAll('a').forEach((a,i)=>a.href=(i?'/studio/?':'/lab.html?')+q)
  root.querySelector<HTMLButtonElement>('#city-start')!.onclick=play
  root.querySelector<HTMLButtonElement>('#city-pause')!.onclick=pause
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  document.body.append(root)
 }
 notice(event:string,side:number){
  this.banner.textContent=event+' · '+(side?'Rouges':'Bleus');this.banner.hidden=false
 }
 clearNotice(){this.banner.hidden=true}
 live(){this.modal.hidden=this.banner.hidden=true;this.el.classList.add('live')}
 overlay(title:string,cta:string,score:number[]){
  this.banner.hidden=true;this.modal.hidden=false;this.el.classList.remove('live')
  this.modal.querySelector('h1')!.textContent=title
  this.modal.querySelector('p')!.textContent='Bleus   '+score.join(' – ')+'   Rouges'
  this.modal.querySelector('button')!.textContent=cta
 }
 update(score:number[],remaining:number,attack:boolean,owner:boolean,receiver?:string){
  const sec=Math.max(0,Math.ceil(remaining-1e-8)),label=receiver?'Passe → '+receiver:attack?owner?'Yanis  ·  Attaque →':'Bleus  ·  Attaque →':'← Défense'
  if(sec===this.second&&score[0]===this.home&&score[1]===this.away&&label===this.possession)return
  this.second=sec;this.home=score[0];this.away=score[1];this.possession=label
  this.board.textContent=score.join(' – ')
  this.clock.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
  this.label.textContent=label
 }
 map(players:Player[],b:GripBall,keepers:readonly {player:Player}[]=[],pressing=-1,receiver=-1){
  const now=performance.now()
  if(now-this.lastDraw<80)return
  this.lastDraw=now
  const c=this.mapCtx
  c.clearRect(0,0,224,114);c.lineWidth=2;c.strokeStyle='#ffffff60'
  c.strokeRect(4,4,216,106);c.strokeRect(112,4,0,106);c.beginPath();c.arc(112,57,20,0,2*Math.PI);c.stroke()
  const dot=(x:number,z:number,r:number,color:string)=>{
   c.fillStyle=color;c.beginPath();c.arc(112+x*6.66,57+z*6.5,r,0,2*Math.PI);c.fill()
  }
  for(const p of players){
   if(p.id===pressing||p.id===receiver)dot(p.x,p.z,8,'#fff')
   dot(p.x,p.z,p.id?5:7,!p.id?'#c9ff56':p.team?'#ff785f':'#65c5ff')
  }
  for(const {player:p} of keepers){
   c.fillStyle=p.team?'#ffcd58':'#50e5bf'
   c.fillRect(108+p.x*6.66,53+p.z*6.5,8,8)
  }
  dot(b.x,b.z,4,'white')
 }
}
