import {touchscreen} from './touch'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {countries,positions,memories,scenes,conclusion} from './story'
import {cuts,skins,shades} from './actors'
import {arrival,showHero,portraitFrame,prepareCity,stadium,graphics,renderMatch,hide,type Profile} from './view'
import {Controls} from './controls'
import {createMatch,type Match,MATCH_DURATION} from './sim'

const ui=document.querySelector('main')!
const $=(s:string)=>ui.querySelector<HTMLElement>(s)!
const on=(s:string,fn:()=>void)=>$(s).onclick=fn
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const key='stp.chapter1.v1'
let player:Profile={first:'',last:'',skin:2,hair:2,tint:0,height:168,weight:56,position:'MOC',foot:'Droit',country:'France',other:'',child:'Europe'}
let answers:string[]=[],resume='',stage='',game:Match|undefined,pad:Controls|undefined
let audio:AudioContext|undefined,muted=false
function sound(f:number,d=.08,g=.06,end=f*.56){
 if(!audio||muted)return
 const a=audio,t=a.currentTime,o=a.createOscillator(),v=a.createGain()
 o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
 v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v);v.connect(a.destination);o.start();o.stop(t+d)
}
document.addEventListener('pointerdown',e=>{
 try{if(!audio&&window.AudioContext)audio=new AudioContext()
 if(audio?.state==='suspended')void audio.resume()
 if((e.target as HTMLElement).closest('button')&&stage!=='game')sound(680,.055,.028)}catch{}
},{capture:true})
function save(page:string){
 resume=page
 try{localStorage.setItem(key,JSON.stringify({player,answers,resume}))}catch{}
}
function page(kind:string,html:string){
 stage=kind;ui.className=kind;ui.innerHTML=html;ui.scrollTop=0
}
function error(e:unknown){
 console.error(e);hide()
 page('center','<article><h2>Chargement interrompu</h2><p>Vérifie ta connexion et l’accès à WebGL 2, puis recharge le chapitre.</p><button class="cta">Recharger</button></article>')
 on('button',()=>location.reload())
}
function home(){
 hide();pad?.dispose();pad=undefined;game?.dispose();game=undefined
 try{const x=JSON.parse(localStorage.getItem(key)||'null')
 if(x){player=x.player;answers=x.answers;resume=x.resume}}catch{}
 page('home',`<section><div class="eyebrow"><i></i> Chapitre 01 &nbsp; / &nbsp; Le city</div>
 <h1>STREET<br><em>TO</em> PRO</h1>
 <button class="cta" id="start">${resume?'Continuer':'Commencer'} <b>⟶</b></button>
 <nav><button id="quick"><span>▶</span> Match rapide</button>${resume?'<button id="again">Nouvelle partie</button>':''}</nav></section>
 <div class="edition">STP &nbsp; / &nbsp; VOL. 01</div>`)
 on('#start',()=>{if(resume.startsWith('souvenir'))memory(+resume.slice(8))
 else if(resume.startsWith('scene'))dialogue(+resume.slice(5))
 else if(resume==='city')void kickOff()
 else create(0)})
 if(resume)on('#again',()=>create(0))
 on('#quick',()=>void kickOff())
}
function opts(items:string[],current:string){return items.map(v=>`<option value="${v}" ${current===v?'selected':''}>${v||'Aucune'}</option>`).join('')}
function palette(name:'skin'|'tint',colors:number[]){
 return `<div class="swatch">${colors.map((c,i)=>`<button type="button" aria-label="${name} ${i+1}" class="${player[name]===i?'active':''}" data-${name}="${i}" style="background:#${c.toString(16).padStart(6,'0')}"></button>`).join('')}</div>`
}
function create(step:number){
 const p=player
 const titles=['Comment tu t’appelles ?','Crée ton joueur','Où tu te sens le mieux ?','Tes nationalités','Où as-tu grandi ?']
 const form=[
 `<label>Prénom<input name="first" autocomplete="off" required maxlength="18" value="${escape(p.first)}" placeholder="Ton prénom"></label>
 <label>Nom<input name="last" autocomplete="off" required maxlength="22" value="${escape(p.last)}" placeholder="Ton nom"></label>`,
 `<div class="pair"><div>Teint${palette('skin',skins)}</div><div>Cheveux${palette('tint',shades)}</div></div>
 <label>Coupe<select name="hair">${opts(cuts,cuts[p.hair])}</select></label>
 <div class="pair">${(['height','weight'] as const).map((k,i)=>`<label>${i?'Poids':'Taille'} · <output>${p[k]}</output> ${i?'kg':'cm'}<input type="range" name="${k}" min="${i?38:145}" max="${i?70:180}" value="${p[k]}"></label>`).join('')}</div>`,
 `<label>Poste préféré<select name="position">${positions.map(o=>`<option value="${o.id}" ${o.id===p.position?'selected':''}>${o.label}</option>`).join('')}</select></label><label>Pied fort<select name="foot">${opts(['Droit','Gauche'],p.foot)}</select></label><small>Au city, tu joues dans le champ avec Kemi et Rudhi.</small>`,
 `<label>Nationalité principale<select name="country">${opts(countries,p.country)}</select></label><label>Deuxième nationalité · Facultatif<select name="other">${opts(['',...countries],p.other)}</select></label>`,
 `<label>Enfance<select name="child">${opts(['Europe','Afrique'],p.child)}</select></label><p>${escape(p.first)} ${escape(p.last)} · 14 ans<br>${p.height} cm &nbsp; / &nbsp; ${p.weight} kg &nbsp; / &nbsp; ${p.position} &nbsp; / &nbsp; ${p.foot}<br>${[p.country,p.other].filter(Boolean).join(' · ')}</p>`]
 page('create',`<form><div class="eyebrow">14 ans &nbsp; / &nbsp; 0${step+1} — 05</div>
 <h2>${titles[step]}</h2>${form[step]}<div id="issue"></div><footer><button type="button" id="prev" aria-label="Retour">←</button><button class="cta">${step===4?'Mes souvenirs':'Suivant'} &nbsp; →</button></footer></form>`)
 void showHero(p,step===1).catch(error)
 on('#prev',()=>step?create(step-1):home())
 for(const k of ['skin','tint'] as const)ui.querySelectorAll<HTMLElement>('[data-'+k+']').forEach(el=>el.onclick=()=>{
  p[k]=Number(el.dataset[k]);el.parentElement!.querySelector('.active')?.classList.remove('active');el.classList.add('active')
  void showHero(p,true).catch(error)
 })
 $('form').oninput=e=>{
  const el=e.target as HTMLInputElement
  if(el.name==='hair'){p.hair=cuts.indexOf(el.value);void showHero(p,true).catch(error)}
  else if(el.name==='height'||el.name==='weight'){p[el.name]=+el.value;el.parentElement!.querySelector('output')!.value=el.value;void showHero(p).catch(error)}
  else if(el.name in p)Object.assign(p,{[el.name]:el.value})
 }
 $('form').onsubmit=e=>{
  e.preventDefault()
  p.first=p.first.trim();p.last=p.last.trim()
  if(!p.first||!p.last){$('#issue').textContent='Renseigne ton prénom et ton nom.';return}
  if(step===3&&p.country===p.other){$('#issue').textContent='Choisis deux pays différents.';return}
  if(step<4)create(step+1);else{answers=[];memory(0)}
 }
}
function tile(n:number){
 return `<div class="art"><img src="/panels.webp" alt="" style="left:${-100*(n%3)}%;top:${-100*Math.floor(n/3)}%"></div>`
}
function memory(n:number){
 hide();save('souvenir'+n)
 const item=memories[n]
 page('memory',`<div class="memory-bg" style="background-image:url('/memories/${item.visualKey}.jpg')"></div>
 <section>${tile(n)}<article><div class="eyebrow">${item.memoryLabel} &nbsp; / &nbsp; 05</div><h2>${item.question}</h2>
 ${item.answers.map((a,i)=>`<button class="choice"><b>0${i+1}</b>${a.text}</button>`).join('')}</article></section>`)
 ui.querySelectorAll<HTMLButtonElement>('.choice').forEach((el,i)=>el.onclick=()=>{
  answers[n]=item.answers[i].id
  if(n<4)memory(n+1);else dialogue(0)
 })
}
function dialogue(n:number,line=0){
 save('scene'+n)
 const entry=scenes[n],d=entry.lines[line],current=Math.floor(line/4)
 const pics=n?[8,1,2]:[5,6,7]
 if(n===1&&line===0)void prepareCity().catch(console.warn)
 page('dialogue',`<section>${pics.map((v,i)=>`<div class="panel ${i===current?'lit':''}">${tile(v)}</div>`).join('')}</section>
 <article><div class="eyebrow">${d.speaker==='Héros'?escape(player.first):d.speaker} <small>${entry.location} &nbsp; / &nbsp; ${line+1} sur 12</small></div>
 <p>${d.text}</p><footer><button id="prev" aria-label="Retour">←</button><div class="steps">${pics.map((_,i)=>`<i class="${current===i?'lit':''}"></i>`).join('')}</div><button id="next">${line===11?(n?'Jouer':'Rejoindre le city'):'Suite'} &nbsp; →</button></footer></article>`)
 const forward=()=>line<11?dialogue(n,line+1):n?enter():dialogue(1)
 const back=()=>line?dialogue(n,line-1):n?dialogue(0,11):memory(4)
 let start=0,swiped=false
 const strip=$('section')
 strip.onpointerdown=e=>{start=e.clientX;swiped=false;strip.setPointerCapture(e.pointerId)}
 strip.onpointerup=e=>{if(Math.abs(e.clientX-start)>36){swiped=true;e.clientX<start?forward():back()}}
 strip.onclick=()=>{if(!swiped)forward()}
 on('#prev',back);on('#next',forward)
}
function enter(){save('city');void kickOff(true)}

const instructions=()=>touchscreen()?'Déplace-toi avec le pouce gauche. Vise en faisant glisser Passe ou Tir, puis relâche. Utilise Appel pour demander le ballon.':'ZQSD ou flèches pour bouger · Maj pour sprinter · J passe · K tir · L feinte · E appel · F protection · C frein · Espace tacle'
let travel=0
async function kickOff(intro=false){
 pad?.dispose();pad=undefined;game?.dispose();game=undefined
 page('center','<article><div class="eyebrow">Le city</div><h2>Entrée sur le terrain…</h2></article>')
 try{
 const [m]=await Promise.all([createMatch(player.first||'Toi',player.foot==='Gauche'),stadium(player)])
 game=m;renderMatch(m,0,true)
 if(intro){
  travel=0
  page('arrival','<section><div class="eyebrow">Chapitre 01 &nbsp; / &nbsp; 14 ans</div><h2>Le city</h2></section><button class="cta" id="join">Entrer en jeu →</button>')
  on('#join',()=>briefing(false))
 }else briefing(false)
 }catch(e){error(e)}
}
function briefing(paused:boolean){
 pad?.dispose();pad=undefined
 page('center',`<article><div class="eyebrow">${paused?'Pause · '+game!.score.join(' — '):'Le city &nbsp; / &nbsp; 3 contre 3'}</div><h2>${paused?'Temps mort':'Avec Kemi et Rudhi'}</h2>
 <p>Les bleus attaquent à droite. Premier à 3 buts ou meilleur score après 3 minutes.</p>
 <p class="tips">${instructions()}</p>
 <div class="options"><button id="quality">${graphics()}</button><button id="sound">${muted?'Son coupé':'Son activé'}</button><button id="quit">Accueil</button></div>
 <button class="cta" id="play">${paused?'Reprendre':'Coup d’envoi'} &nbsp; →</button></article>`)
 on('#quality',()=>{$('#quality').textContent=graphics(true)})
 on('#sound',()=>{muted=!muted;$('#sound').textContent=muted?'Son coupé':'Son activé'})
 on('#quit',home);on('#play',play)
}
let radar:CanvasRenderingContext2D,delay=0
function play(){
 page('game',`<div id="pad"></div><button id="pause" aria-label="Pause">Ⅱ</button>
 <div id="score"><span>NOUS</span><strong>0 &nbsp; 0</strong><span>EUX</span><time>03:00</time></div>
 <canvas width="250" height="126" id="map"></canvas><div id="pointer"></div><div id="goal"></div>`)
 pad=new Controls($('#pad'));pad.update(game!);delay=0
 radar=($('#map') as HTMLCanvasElement).getContext('2d')!
 on('#pause',()=>briefing(true))
}
function frame(dt:number){
 const m=game!
 if(stage==='center'){renderMatch(m,dt);return}
 if(!pad)return
 m.step(dt,pad.sample())
 pad.update(m)
 const v=renderMatch(m,dt)
 $('#pointer').style.transform='translate('+((v.x+1)*innerWidth/2)+'px,'+((1-v.y)*innerHeight/2)+'px)'
 for(const e of m.events){
  if(e.type==='goal'){sound(440,.62,.1,820);$('#goal').textContent=e.team?'But adverse':'But !'}
  if(e.type==='pass'||e.type==='shoot'||e.type==='tackle')sound(160,.17,.13,39)
  if(e.type==='touch')sound(108,.07,.07,60)
 }
 if(m.goalPause<=0)$('#goal').textContent=''
 $('#score strong').textContent=m.score.join('  –  ')
 const sec=Math.max(0,Math.ceil(MATCH_DURATION-m.elapsed))
 $('time').textContent='0'+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 const c=radar;c.clearRect(0,0,250,126);c.strokeStyle='#ffffff66';c.lineWidth=2;c.strokeRect(125,0,1,126)
 c.beginPath();c.arc(125,63,21,0,7);c.stroke()
 for(const p of [...m.players,m.ball]){
  c.beginPath();c.fillStyle=!('id'in p)?'#fff':p.id===0?'#ffcd52':p.team?'#ff6452':'#58aeff'
  c.arc(125+p.x*7.32,63+p.z*7,'id'in p?7:5,0,7);c.fill()
 }
 if(m.finished){delay+=dt;if(delay>.85)finish(m)}
}
function finish(m:Match){
 pad?.dispose();pad=undefined
 const stat=(n:number,s:string)=>n+' '+s+(n>1?'s':'')
 const [a,b]=m.score,s=m.stats,lines=conclusion(a,b,s.goals,s.passes,answers)
 page('end',`<section>${tile(8)}<article><div class="eyebrow">Chapitre 01 &nbsp; / &nbsp; Fin du match</div><h2>${a>b?'Victoire':a<b?'Défaite':'Match nul'} &nbsp; ${a} — ${b}</h2>
 <small>${[stat(s.goals,'but'),stat(s.shots,'tir'),stat(s.passes,'passe'),stat(s.tackles,'tacle')].join(' · ')}</small>
 ${lines.map(l=>`<p><b>${l.speaker==='Héros'?escape(player.first||'Toi'):l.speaker}</b> ${l.text}</p>`).join('')}
 <footer><button id="quit">Accueil</button><button class="cta" id="again">Rejouer →</button></footer></article></section>`)
 on('#quit',home);on('#again',()=>void kickOff())
}
window.addEventListener('keydown',e=>{
 if(e.repeat)return
 if(e.code==='Escape'&&stage==='game')briefing(true)
 else if(e.code==='Escape'&&stage==='center'&&game)play()
 else if(stage==='dialogue'&&['ArrowLeft','ArrowRight','Space','Enter'].includes(e.code)){
 e.preventDefault();$(e.code==='ArrowLeft'?'#prev':'#next').click()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stage==='game')briefing(true)})
let last=performance.now()
function loop(t:number){
 const dt=Math.max(.001,Math.min(.1,(t-last)/1000));last=t
 if(stage==='create')portraitFrame(dt)
 if(game&&stage==='arrival')arrival(game,dt,travel+=dt)
 if(game&&(stage==='center'||stage==='game'))frame(dt)
 requestAnimationFrame(loop)
}
if(import.meta.env.DEV)Object.defineProperty(window,'__match',{get:()=>game})
home();requestAnimationFrame(loop)

