import {release} from './stp-engine/stride-release'
import {readRegistry,selectAssets,type Registry,type Selection} from './stp-engine/registry'
import {loadDual} from './lab-control-panel'
import {makeFootballPaceProfile} from './lab-physical-profile'
import './studio-dock.css'
type View={showRuntime(selection:Selection):Promise<void>}
const page=document.body.dataset.stpStudio
const q=new URLSearchParams(location.search)
const mark=(tag:string,value='')=>{const el=document.createElement(tag);el.textContent=value;return el}
const view=()=>(window as Window&{STPCharacterViewer?:View}).STPCharacterViewer
const section=mark('details') as HTMLDetailsElement;section.id='stp-studio-dock';section.open=!(page==="performance"&&q.get("pack")===release.pack)
const title=mark('summary','STP Studio · ressources du jeu'),main=mark('div')
const controls=mark('div');controls.className='studio-controls'
const status=mark('p','Chargement du catalogue…');status.className='studio-status';status.setAttribute('aria-live','polite')
const channel=document.createElement('select'),actor=document.createElement('select'),pack=document.createElement('select')
channel.setAttribute('aria-label','Canal des ressources');actor.setAttribute('aria-label','Personnage jeu');pack.setAttribute('aria-label','Animation jeu')
channel.add(new Option('Stable · référence','stable'));channel.add(new Option('Candidat · essai','candidate'))
channel.value=q.get('canal')==='candidate'?'candidate':'stable'
const play=mark('a','Tester avec le ballon') as HTMLAnchorElement,duel=mark('a','Duel 1v1') as HTMLAnchorElement
const sibling=mark('a',page==='character'?'Studio animation / 3v3':'Character Studio') as HTMLAnchorElement
const rollback=mark('button','Revenir au stable') as HTMLButtonElement
const preview=mark('button','Voir le personnage du jeu') as HTMLButtonElement
preview.type=rollback.type='button';play.className='primary'
const stats=mark('details') as HTMLDetailsElement,statsTitle=mark('summary','Attributs pour le test'),inputs=mark('div')
const playerStats=loadDual()
const summary=mark('small')
const nativeInputs=new Map<string,HTMLInputElement>()
const dockInputs=new Map<string,HTMLInputElement>()
for(const [field,label] of [['vitesse','Vitesse'],['acceleration','Accélération'],['dribble','Dribble'],['controle','Contrôle'],['endurance','Endurance']] as const){
 const wrap=mark('label',label),input=document.createElement('input')
 input.type='number';input.inputMode='numeric';input.min='1';input.max='99';input.value=String(playerStats[field]);input.dataset.stpStat=field
 input.onchange=()=>{
  const parsed=Number(input.value)
  playerStats[field]=Number.isFinite(parsed)?Math.max(1,Math.min(99,Math.round(parsed))):50
  input.value=String(playerStats[field])
  try{localStorage.setItem('stp:dual-controls:v1',JSON.stringify(playerStats))}catch{}
  refreshStats()
  const native=nativeInputs.get(field);if(native){native.value=String(playerStats[field]);native.dispatchEvent(new Event('input'))}
 }
 dockInputs.set(field,input)
 wrap.append(input);inputs.append(wrap)
}
const refreshStats=()=>{
 const p=makeFootballPaceProfile(playerStats)
 summary.textContent='Vitesse ×'+p.speedFactor.toFixed(2)+' · Accélération ×'+p.accelerationFactor.toFixed(2)+
 ' · Les mêmes valeurs se retrouvent dans le Lab.'
}
refreshStats()
stats.append(statsTitle,inputs,summary)
const review=mark('a','Étudier les appuis') as HTMLAnchorElement
const tools=mark('div');tools.className='studio-links';tools.append(play,duel,review,sibling,rollback)
const production=mark('a','Production Manager') as HTMLAnchorElement
const share=q.get('_vercel_share')
const game=mark('a','City · 3v3 candidat') as HTMLAnchorElement
const fixture=new URLSearchParams({match:'3v3',stp:'1',canal:'candidate',joueur:release.actor,pack:release.pack,revision:release.revision,revisionPack:release.revisionPack})
if(share)fixture.set('_vercel_share',share)
game.href='/lab.html?'+fixture;tools.prepend(game)
if(page==='performance')document.addEventListener('click',event=>{
 if(!(event.target instanceof Element)||!event.target.closest('#play'))return
 event.preventDefault();event.stopImmediatePropagation();location.assign(game.href)
},true)
production.href='/production/'+(share?'?'+new URLSearchParams({_vercel_share:share}):'')
tools.append(production)
if(page==='character')tools.append(preview)
const catalogue=mark('details') as HTMLDetailsElement
const trace=mark('div');trace.className='studio-links'
for(const [label,href] of [['Avec diagnostic','/lab.html?profil=1'],['Stadium · séparé','https://stp-stadium-studio.vercel.app/'],['État de l’intégration','/stp-registry/SOURCES.md']]){
 const a=mark('a',label) as HTMLAnchorElement;a.href=href;trace.append(a)
}
catalogue.append(mark('summary','Autres ateliers et état des connexions'),trace)
controls.append(channel,actor,pack)
main.append(controls,tools,status,stats,catalogue);section.append(title,main)
document.body.append(section)
if(page==='performance'){
 const connect=()=>{
  for(const field of ['vitesse','acceleration','dribble','controle','endurance'] as const){
   const el=document.getElementById(field)
   if(!(el instanceof HTMLInputElement)||nativeInputs.has(field))continue
   nativeInputs.set(field,el)
   el.value=String(playerStats[field]);el.dispatchEvent(new Event('input'))
   el.addEventListener('input',()=>{
    playerStats[field]=Math.max(1,Math.min(99,Math.round(Number(el.value))))
    dockInputs.get(field)!.value=String(playerStats[field])
    try{localStorage.setItem('stp:dual-controls:v1',JSON.stringify(playerStats))}catch{}
    refreshStats()
   })
  }
  return nativeInputs.size===5
 }
 if(!connect()){
  const source=document.getElementById('sliders')
  if(source){const observer=new MutationObserver(()=>{if(connect())observer.disconnect()});observer.observe(source,{childList:true,subtree:true})}
 }
}
let reg:Registry|undefined,selection:Selection|undefined,generation=0
const queryFor=(s:Selection)=>{
 const p=new URLSearchParams({stp:'1',canal:s.channel,joueur:s.actor.id,pack:s.pack?.id??'none',revision:s.actor.version,revisionPack:s.pack?.version??'none'})
 const access=q.get('_vercel_share');if(access)p.set('_vercel_share',access)
 return p
}
function links(){
 review.hidden=true
 if(!selection){play.removeAttribute('href');duel.removeAttribute('href');preview.disabled=true
  sibling.href=page==='character'?'/studio/':'/studio-character/';return}
 preview.disabled=false;const p=queryFor(selection)
 play.href='/lab.html?'+p
 if(selection.channel==='candidate'&&selection.pack?.id===release.pack){
  review.hidden=false
  review.href=play.href+'&maitrise=reference&replay=course&vue=side'
 }
 sibling.href=(page==='character'?'/studio/':'/studio-character/')+'?'+p
 p.set('atelier','duel');duel.href='/lab.html?'+p
 const check=trace.firstElementChild as HTMLAnchorElement
 p.delete('atelier');p.set('profil','1');check.href='/lab.html?'+p
 const d=selection
 status.textContent=d.actor.name+' · '+(d.pack?.name??'sans pack natif')+
  (d.channel==='candidate'?' · Essai isolé, jamais stable automatiquement.':' · Version de référence.')
}
function choose(preferred?:string|null){
 if(!reg)return
 const compatible=reg.packs.filter(p=>p.actors.includes(actor.value))
 pack.replaceChildren(new Option('Pack embarqué / aucun remplacement','none'))
 for(const p of compatible)pack.add(new Option(p.name,p.id))
 pack.value=preferred&&[...pack.options].some(o=>o.value===preferred)?preferred:compatible.find(p=>p.id===reg!.defaultPack)?.id??compatible[0]?.id??'none'
 selection=selectAssets(reg,actor.value,pack.value);links()
}
async function load(preferredActor?:string|null,preferredPack?:string|null){
 const n=++generation
 selection=undefined;links();status.textContent='Chargement du catalogue…'
 try{
  const catalog=await readRegistry(channel.value==='candidate'?'candidate':'stable')
  if(n!==generation)return
  reg=catalog;actor.replaceChildren(...reg.actors.map(x=>new Option(x.name,x.id)))
  actor.value=preferredActor&&reg.actors.some(x=>x.id===preferredActor)?preferredActor:reg.defaultActor
  choose(preferredPack)
 }catch(e){if(n===generation){status.textContent='Catalogue refusé ou indisponible. Reviens au canal stable.';console.error(e)}}
}
const show=async()=>{
 if(!selection||!view())return
 try{await view()!.showRuntime(selection)}catch(e){status.textContent='Chargement refusé. Le personnage déjà affiché est conservé.';console.error(e)}
}
actor.onchange=()=>{choose();if(page==='character')void show()}
pack.onchange=()=>{if(reg){selection=selectAssets(reg,actor.value,pack.value);links();if(page==='character')void show()}}
channel.onchange=()=>{void load(actor.value).then(show)}
rollback.onclick=()=>{channel.value='stable';void load().then(show)}
preview.onclick=()=>{void show()}
window.addEventListener('stp-character-ready',()=>{if(q.has('joueur'))void show()})
await load(q.get('joueur'),q.get('pack'))
if(q.has('joueur'))await show()
