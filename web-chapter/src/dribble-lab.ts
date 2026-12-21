import {walkCanContinue} from './walk-contact-window'
import {canLetBallRoll,canWalkBetweenTouches} from './stride-roll-window'
import {groundTouchPace} from './ground-touch-dose'
import {LocomotionEngine,locomotionDefaults} from './locomotion-engine'
import {ReferenceLocomotion} from './locomotion-reference'
import {installLocomotionPanel} from './locomotion-panel'
import {strideRelease} from './stride-pocket'
import {masteryTouch,masteryBlend,masteryApproach,type MasteryMode,type GroundPoint} from './ball-mastery'
import {ContinuityBlend} from './movement-continuity'
import {contactView} from './contact-view'
import {contactReplays,replaySample,type ReplayId,type Replay} from './contact-replays'
import {ContactJournal,ContactResolver,SupportPlanner,TouchPlanner,worldSurface,type TouchTicket} from './contact-foundation'
import {keepBallAhead,loadedFineStep} from './fine-approach'
import {FinePhrasing,fineCueWindow} from './fine-phrasing'
import {FineSession} from './fine-session'
import {connectedTouchExit,connectedWalkVelocity,approachToKeep,controlPocketExit,retainSlowCarry,fineStandVelocity,possessionWeight,secureDead,secureStick} from './near-possession'
import {strongFootGrip,gripStrength,shortCarryExit,shotProfile,strikeVelocity,strikeLabels,curveImpulse,type StrikeStyle} from './ball-actions'
import {LabDefense,type DefenseContact} from './lab-defense'
import {solveAerialContact,type AerialKind} from './lab-aerial'
import {footLimitedHeading,stanceHeading} from './stance-heading'
import {AstraFeintSteps} from './astra-feint-steps'
import {ShoulderFeint,studioFeintFrame} from './shoulder-feint'
import {VerticalAppuis,appuiIntent} from './vertical-appuis'
import {BodyBallDissociation} from './body-ball-dissociation'
import {FineAppuis,requestedSole} from './fine-appuis'
import {defaultFootProfile,footProfileKey,footRating,readFootProfile,canCarryWithDominant} from './foot-profile'
import {AdaptiveIntent,adaptiveDefaults,chooseBoot,softRelease,labCapability} from './adaptive-dribble'
import {installDribblePanel,createDribbleDebug} from './dribble-tuning'
import {BodySteering} from './body-steering'
import {CloseStep} from './close-step'
import type {AstraFrame} from './astra-performance'
import {bindAstra,loadAstraSkin} from './astra-skin'
import type {LimbColliders} from './limb-colliders'
import {createLabBallMaterial} from './lab-ball-surface'
import {LabPacing,driveLabSteps} from './lab-pacing'
import {LabProfiler,attachProfiler,type Isolation} from './lab-profiler'
import {poseBuffer} from './pose-buffer'
import {Shoulder} from './shoulder'
import {Duel} from './duel'
import * as T from 'three'
import type R from '@dimforge/rapier3d-compat'
import {createActor,loadActors} from './actors'
import {buildCity} from './city'
import {Controls,LAB_STICK_TRAVEL,type LabControlsMode} from './controls'
import {BALL_RADIUS as radius,bootSurface,directedBootSurface,type ContactTarget,type Side,type Surface} from './contact-target'
import type {Input,Player} from './sim'
import {defaults,touchOutput,receiveGesture,type ReceiveGesture} from './oriented-touch'
import './dribble-lab.css'
const step=1/60, {clamp,smoothstep}=T.MathUtils
const $=(id:string)=>document.getElementById(id)!
const canvas=$('lab-world') as HTMLCanvasElement
const params=new URLSearchParams(location.search)
const locomotionLab=params.get('locomotion-lab')==='1'
let locomotionCandidate=params.get('version')!=='origine'
const locomotionEngine=new LocomotionEngine(),locomotionOriginal=new ReferenceLocomotion()
const locomotionSettings={...locomotionDefaults}
const locoVisuals={ownHeading:true,procedural:true,ik:true},locoSkin={ik:true,floor:true}
const locoInput:Input={x:0,z:0}
let locoOutput:HTMLOutputElement|undefined,locoDiag=false,locoEvent=-1,locoPending=-1,locoLatency=-1,locoFps=0,locoFrameMs=0
const masteryLab=!locomotionLab&&params.has('maitrise')
const masteryParam=params.get('maitrise')
const stridePocket=masteryParam==='foulee'
const masteryMode:MasteryMode=stridePocket?'options':masteryParam==='options'||masteryParam==='directe'?masteryParam:'reference'
let strideTrace:ReturnType<typeof strideRelease>|undefined
let strideCount=0
const twoStepView=!locomotionLab&&!masteryLab&&params.get('essai')==='45'
const validation=masteryLab||twoStepView||!locomotionLab&&params.has('mouvement')
const continuous=masteryLab||!twoStepView&&params.get('mouvement')==='1'
let masteryLast:ReturnType<typeof masteryTouch>|undefined
let masteryTouches=0,stagedNoBall=false
let trackedMotion:{id:ReplayId;foot:Side;velocity:GroundPoint[]}|undefined
let referenceMotion:readonly GroundPoint[]|undefined
let masteryHud:HTMLElement|undefined

const compareContacts=validation||!locomotionLab&&params.has('contact-fondation')
const foundation=twoStepView?false:validation?params.get('mouvement')!=='origine':params.get('contact-fondation')==='1'
const continuingBody=new ContinuityBlend()
const supportPlanner=new SupportPlanner(),touchPlanner=new TouchPlanner(),contactResolver=new ContactResolver(),contactJournal=new ContactJournal()
let labContactTrace:Record<string,unknown>={}
let contactTick=0,continuousImpulseCount=0,visualContactTime=-10
const predictedContact=new T.Vector3(),lastContactPoint=new T.Vector3(),lastContactImpulse=new T.Vector3()
const perfDiag=params.get('diag')==='1'
const cadenceBefore=params.get('cadence')==='avant'
const autoBefore=params.get('net')==='avant'
const leanFrame=params.get('fps')!=='avant'
const mobileFlow=leanFrame&&matchMedia('(pointer:coarse)').matches
const stickSprint=params.get('sprint')!=='bouton'
const dualMobile=matchMedia('(pointer:coarse)').matches&&params.get('commandes')!=='simples'
const floatingStick=matchMedia('(pointer:coarse)').matches&&params.get('joystick')!=='fixe'
const fluidView=params.get('fluidite')!=='v2'
const newYanis=params.get('yanis')!=='v1.5'&&params.get('skin')!=='astra-v1'
const latestAstra=newYanis&&!['v1','v1.6','legacy'].includes(params.get('yanis')??'')
const plantGuard=params.get('yanis')!=='v1.5'&&params.get('guard')!=='off'
const firstAppui=params.get('appui')!=='avant'
 const liveCut=params.get('crochet')==='appui'
const walkBetween=params.get('roulement')==='deux-appuis'
const corridorView=twoStepView&&params.has('couloir')
const corridorOn=params.get('couloir')==='candidat'
const walkComparison=twoStepView&&params.has('intention')
const walkFirst=params.get('intention')==='complet'
const quietRoll=walkBetween||params.get('roulement')==='libre'
const adaptive=params.get('dribble')!=='v6'
const cadenceUpdate=adaptive&&params.get('appuis')!=='v1'
const bodyMode=cadenceUpdate&&params.get('body')!=='v1.1'
const verticalMode=bodyMode&&params.get('micro')!=='v1.2'
const turnAppuis=verticalMode&&params.get('virage')!=='v1.4'
const skillDrills=adaptive&&params.get('drills')!=='v1.7'
const legacyCarry=params.get('conduite')==='avant'
const wideBootCarry=!legacyCarry&&params.get('conduite')!=='contacts'
const turnOutsideBoot=params.get('cheville')!=='avant'
const newMicroCarry=wideBootCarry&&turnOutsideBoot&&params.get('virage')!=='avant'
const nearPossession=newMicroCarry&&params.get('possession')!=='avant'
const besideFine=nearPossession&&params.get('f1')!=='avant'
const fineSession=new FineSession()
const pacedWalk=params.get('marche')!=='avant'
const connectedCarry=params.get('liaison')!=='avant'
const ballFirst=params.get('suivi')!=='avant'
const alignImpact=params.get('contact-visuel')!=='avant'
const continuousLeather=params.get('cuir')!=='avant'
const footComparison=twoStepView&&params.has('appui-visuel')
const carryPose=params.get('appui-visuel')==='foulee'
let visualQuietPlant=false
const pivotOnSteps=params.get('appuis-proches')!=='avant'
const arcAppuis=new VerticalAppuis()
const finePhrasing=new FinePhrasing()
const pivotFeet=turnAppuis&&plantGuard&&params.get('pivot')!=='v1.6'
const sharpFeint=verticalMode&&params.get('feinte')!=='v1.3'
const shoulderFeint=new ShoulderFeint()
const feintSteps=new AstraFeintSteps()
const sweptLimbs=params.get('collisions')!=='avant'
const sideZones=params.get('surfaces')!=='avant'
const touchExperiment=params.get('touche')
const touchExtra=touchExperiment==='franche'?.47:touchExperiment==='longue'?.64:0
const contactV2=!locomotionLab&&params.get('contact-v2')!=='avant'
const slowContact=!locomotionLab&&sideZones&&params.get('contact-lent')!=='origine'
const dominantPocket=params.get('pied-fort')!=='avant'
const cleanRoll=params.get('premiere-touche')!=='avant'
const footIdentity=dominantPocket&&params.get('profil-pied')!=='avant'
const vertical=new VerticalAppuis()
const bodyStyle=new BodyBallDissociation()
const labTitle=skillDrills?(latestAstra?'LAB FOOTBALL · YANIS 05':fluidView?'LAB FOOTBALL · V2.1':'LAB FOOTBALL · V2'):pivotFeet?'YANIS · PIVOTS V1.7':newYanis&&turnAppuis?'YANIS · APPUIS V1.6':turnAppuis&&sharpFeint?'APPUIS EN VIRAGE · V1.5':sharpFeint?'FEINTES D’ÉPAULE · V1.4':verticalMode?'MICRO-APPUIS · V1.3':bodyMode?'CORPS / BALLON · V1.2':cadenceUpdate?'CONDUITE ADAPTATIVE · V1.1':adaptive?'CONDUITE ADAPTATIVE · V1':'LAB DE CONDUITE · V6'
const fineAppuis=new FineAppuis()
const adapt=new AdaptiveIntent(),tuning={...adaptiveDefaults}
const controls=new Controls($('lab-pad'),true,adaptive,stickSprint,floatingStick,dualMobile)
if(mobileFlow)document.body.classList.add('mobile-flow')
if(firstAppui)$('lab-pad').style.setProperty('--close-ring-inset',`${50-100*(floatingStick?LAB_STICK_TRAVEL:.34)*secureStick}%`)
const player:Player={id:0,name:'Toi',team:0,x:0,z:0,vx:0,vz:0,fx:1,fz:0,keeper:false,action:'idle',actionTime:0,hasBall:false,calling:false}
const ball={x:0,y:radius,z:0,vx:0,vy:0,vz:0}
const scene=new T.Scene()
const contactOverlay=compareContacts?contactView(scene):undefined
const viewShoe=new T.Vector3(),viewPad=new T.Vector3(),viewAxis=new T.Vector3(),viewBall=new T.Vector3(),viewEnd=new T.Vector3(),viewCollider=new T.Vector3(),viewRotation=new T.Quaternion()
let inspectContacts=params.get('contact-vue')==='1'
let replay:ReplayId|undefined,replayTick=0,replayLabel:HTMLElement|undefined
let replayPaused=false,replayEnded=false,validationCam=params.get('vue')??'gameplay',cleanView=false
function replayInput(id:ReplayId,i:number):Input {
 const src=replaySample(id,i)
 return {...src,z:preferred===1?-src.z:src.z,analogMovement:!id.startsWith('circle')&&!id.startsWith('offset')}
}
function advanceReplay(){
 if(!replay||replayEnded)return false
 const fixture=contactReplays[replay] as Replay
 if(replayTick===fixture.count){replayEnded=true;replayPaused=true;refreshReplay();return false}
 const i=replayTick++
 tick(replayInput(replay,i))
 if(masteryLab&&!stagedNoBall&&trackedMotion?.id===replay)trackedMotion.velocity.push({x:player.vx,z:player.vz})
 if(replayTick===fixture.count){replayEnded=true;replayPaused=true}
 refreshReplay()
 return true
}
function refreshReplay(){
 if(!replayLabel)return
 const active=replay?contactReplays[replay] as Replay:undefined
 replayLabel.textContent=active?replayEnded?'Fin · '+replayTick:replayPaused?'Pause · '+replayTick:'Lecture · '+replayTick:'Jeu libre'
 const toggle=document.getElementById('validation-pause')
 if(toggle){toggle.textContent=replayPaused?'Lecture':'Pause';(toggle as HTMLButtonElement).disabled=!active||replayEnded}
 if(masteryLab){
  const btn=document.getElementById('mastery-noball') as HTMLButtonElement|null
  if(btn)btn.disabled=!trackedMotion||trackedMotion.velocity.length!==(contactReplays[trackedMotion.id] as Replay).count
  if(masteryHud)masteryHud.textContent=stagedNoBall?'Sans ballon · vitesse calée sur le replay précédent':masteryLast?'Sorties estimées après la touche : '+masteryLast.count+'/5 · pas un score de maîtrise':'Compare les directions après une touche, pas juste la proximité.'
 }
}
function advanceExact(){
 const selector=document.getElementById('contact-replay') as HTMLSelectElement
 if(!replay||replayEnded)beginContactReplay(selector.value as ReplayId,true)
 replayPaused=true
 if(advanceReplay()){
  previous.set(ball.x,ball.y,ball.z)
  render(step,1)
 }
}
function toggleCleanView(){
 cleanView=!cleanView
 document.body.classList.toggle('clean-validation',cleanView)
 resize();previous.set(ball.x,ball.y,ball.z);render(step,1)
 if(cleanView&&!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{})
 if(!cleanView&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
}

let viewStamp=-1
function beginContactReplay(id:ReplayId,paused=false,noBall=false){
 reset()
 const config=contactReplays[id] as Replay
 if(noBall&&trackedMotion?.id===id&&trackedMotion.foot===preferred&&trackedMotion.velocity.length===config.count){
  stagedNoBall=true;referenceMotion=trackedMotion.velocity;handover=null;body.setTranslation({x:-13,y:2,z:7},true);body.setLinvel({x:0,y:0,z:0},true);body.setEnabled(false);syncBall();previous.set(ball.x,ball.y,ball.z)
 }else if(config.ball){
  const [x,offsetZ]=config.ball,z=validation&&preferred===1?-offsetZ:offsetZ
  body.setTranslation({x:player.x+x,y:radius+.001,z:player.z+z},true)
  body.setLinvel({x:0,y:0,z:0},true);syncBall();previous.set(ball.x,ball.y,ball.z)
 }
 replay=id;replayTick=0;replayPaused=paused;replayEnded=false
 if(masteryLab&&!stagedNoBall)trackedMotion={id,foot:preferred,velocity:[]}
 if(validation)refreshReplay();else if(replayLabel)replayLabel.textContent=config.label
}
function initContactControls(){
 if(!compareContacts)return
 const aside=document.createElement('aside')
 aside.id='contact-lab-panel'
 aside.innerHTML='<header><b>LAB CONTACT · V1</b><span id="contact-run"></span></header><div class="contact-tools"><button id="contact-compare" type="button"></button><button id="contact-overlay" type="button">Vue contacts</button><button id="contact-export" type="button">Journal JSON</button></div><div class="contact-tools"><select id="contact-replay" aria-label="Replay de conduite"></select><button id="contact-play" type="button">Relancer</button></div><small id="contact-legend">Jaune : appui · violet : chaussure · bleu : collider · turquoise : surface · vert : prévision · orange : impulsion</small>'
 if(validation){
  aside.innerHTML='<header><b id="validation-mode"></b><span id="contact-run"></span></header><div class="contact-tools"><select id="contact-replay" aria-label="Replay"></select><button id="contact-play">Relancer</button><button id="validation-free">Jeu libre</button><button id="contact-compare">A/B</button></div><div class="contact-tools"><button id="validation-pause">Pause</button><button id="validation-frame" title="Avancer de 16,7 ms">+1 image</button><select id="validation-rate" aria-label="Vitesse"><option value="1">100 %</option><option value=".5">50 %</option><option value=".25">25 %</option></select><select id="validation-camera" aria-label="Caméra"><option value="gameplay">Gameplay</option><option value="side">Latérale</option><option value="feet">Jambes</option><option value="top">Dessus</option></select></div><details><summary>Options visuelles</summary><div class="contact-tools"><button id="contact-overlay">Contacts</button><button id="contact-export">Journal JSON</button><button id="validation-full">Plein écran</button><button id="validation-origin">Version d’origine</button></div><small id="contact-legend">Jaune : appui · violet : chaussure · bleu : collider · turquoise : surface · vert : prévision · orange : impulsion</small></details>'
  if(masteryLab){
   aside.innerHTML=aside.innerHTML.replace('<button id="contact-compare">A/B</button>','<select id="mastery-mode" aria-label="Profil de maîtrise"><option value="reference">A · Référence</option><option value="directe">B · Touches directes</option><option value="options">C · Garde des options</option><option value="foulee">D · Ballon à une foulée</option></select>').replace('<button id="validation-origin">Version d’origine</button>','<button id="mastery-noball" title="Terminer un replay avec ballon pour caler la vitesse">Sans ballon · même vitesse</button>')
   aside.insertAdjacentHTML('beforeend','<small id="mastery-feedback"></small>')
   // Keep comparison by first play explicit; changing preset enters free play unless a replay is running.
  }
  document.body.classList.add('movement-validation')
 }
 document.body.append(aside)
 if(validation){
  const reserve=()=>{document.body.style.setProperty('--validation-rail',(aside.offsetHeight+12)+'px');resize()}
  new ResizeObserver(reserve).observe(aside);reserve()
 }
 replayLabel=$('contact-run');const selector=$('contact-replay') as HTMLSelectElement
 for(const [id,r] of Object.entries(contactReplays))selector.add(new Option(r.label,id))
 const named=(params.get('replay')??(twoStepView?'deux-pas-45':null)) as ReplayId
 if(Object.hasOwn(contactReplays,named))selector.value=named
 if(validation){
  $('validation-mode').textContent=masteryLab?'MAÎTRISE · LAB':twoStepView?(corridorView?(corridorOn?'B · Poussée et appuis':'A · Version précédente'):walkComparison?(walkFirst?'B · Marche et touche utile':'A · Version précédente'):footComparison?(carryPose?'B · Appuis stabilisés':'A · Appuis précédents'):(walkBetween?'B · Touches espacées':'A · Roulement libre')):continuous?'B · Mouvement continu':foundation?'A · Contact V1':'Origine · Lab'
  if(masteryLab){
   masteryHud=$('mastery-feedback')
   const choice=$('mastery-mode') as HTMLSelectElement
   choice.value=stridePocket?'foulee':masteryMode
   choice.onchange=()=>{
    const url=new URL(location.href);url.searchParams.set('maitrise',choice.value)
    url.searchParams.set('vue',validationCam)
    url.searchParams.set('contact-vue',inspectContacts?'1':'0')
    if(replay)url.searchParams.set('replay',selector.value);else url.searchParams.delete('replay')
    location.href=url.href
   }
   $('mastery-noball').onclick=()=>{if(trackedMotion){selector.value=trackedMotion.id;beginContactReplay(trackedMotion.id,false,true)}}
  }
  const camSelect=$('validation-camera') as HTMLSelectElement
  camSelect.value=validationCam
  camSelect.onchange=()=>{validationCam=camSelect.value;if(replayPaused){previous.set(ball.x,ball.y,ball.z);render(step,1)}}
  const rate=$('validation-rate') as HTMLSelectElement
  rate.onchange=()=>{slow=Number(rate.value);$('slow').textContent=slow===1?'1×':slow===.5?'0,5×':'0,25×'}
  $('validation-pause').onclick=()=>{replayPaused=!replayPaused;refreshReplay()}
  $('validation-frame').onclick=advanceExact
  $('validation-free').onclick=()=>{if(stagedNoBall)reset();replay=undefined;replayPaused=false;replayEnded=false;refreshReplay()}
  $('validation-full').title='Toucher le terrain ou Échap pour ressortir'
  $('validation-full').onclick=toggleCleanView
  canvas.addEventListener('click',()=>{if(cleanView)toggleCleanView()})
  document.addEventListener('keydown',e=>{if(cleanView&&e.key==='Escape')toggleCleanView()})
  if(twoStepView)$('validation-origin').hidden=true
  else if(!masteryLab)$('validation-origin').onclick=()=>{
   const url=new URL(location.href);url.searchParams.set('mouvement','origine');url.searchParams.set('replay',selector.value);url.searchParams.set('vue',validationCam);location.href=url.href
  }
  refreshReplay()
 }
 if(!masteryLab)$('contact-compare').textContent=twoStepView?((corridorView?corridorOn:walkComparison?walkFirst:footComparison?carryPose:walkBetween)?'Voir A':'Voir B'):validation?(continuous?'A · Contact V1':'B · Mouvement continu'):foundation?'Expérimental → Référence':'Référence → Expérimental'
 if(!masteryLab)$('contact-compare').onclick=()=>{
  const url=new URL(location.href);if(twoStepView){if(corridorView)url.searchParams.set('couloir',corridorOn?'avant':'candidat');else if(walkComparison)url.searchParams.set('intention',walkFirst?'avant':'complet');else if(footComparison)url.searchParams.set('appui-visuel',carryPose?'avant':'foulee');else url.searchParams.set('roulement',walkBetween?'libre':'deux-appuis');url.searchParams.set('vue',validationCam)}else if(validation){url.searchParams.set('mouvement',continuous?'0':'1');url.searchParams.set('vue',validationCam)}else url.searchParams.set('contact-fondation',foundation?'0':'1')
  url.searchParams.set('replay',selector.value);url.searchParams.set('contact-vue',inspectContacts?'1':'0');location.href=url.href
 }
 $('contact-overlay').setAttribute('aria-pressed',String(inspectContacts))
 $('contact-overlay').onclick=()=>{inspectContacts=!inspectContacts;$('contact-overlay').setAttribute('aria-pressed',String(inspectContacts));$('contact-legend').hidden=!inspectContacts}
 $('contact-legend').hidden=!inspectContacts
 $('contact-play').onclick=()=>beginContactReplay(selector.value as ReplayId)
 $('contact-export').onclick=()=>{
  const blob=new Blob([JSON.stringify({version:1,mode:continuous?'mouvement':foundation?'contact-v1':'reference',reference:'48ff67a',replay:replay??selector.value,dominantFoot:preferred,contactJournal:contactJournal.read(),legacyContacts:events},null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='STP-contact-journal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }
 if(Object.hasOwn(contactReplays,named))beginContactReplay(named)
}

const cam=new T.PerspectiveCamera(42,1,.05,180)
const renderer=new T.WebGLRenderer({canvas,antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance'})
renderer.outputColorSpace=T.SRGBColorSpace
const profiler=params.get('profil')==='1'?new LabProfiler(renderer.getContext() as WebGL2RenderingContext):undefined
const emptyScene=profiler?new T.Scene():undefined
let profileMode:Isolation='normal',profileHud:((fps:number)=>void)|undefined
const mobile=matchMedia('(pointer:coarse)').matches
const legacyBody=params.get('locomotion')==='v3'
const heading=new BodySteering(),closeStep=new CloseStep()
const useCloseStep=params.get('appuis')!=='v5'
type Quality='auto'|'fluid'|'sharp'
let quality:Quality='auto', autoEconomy=mobile
const pacing=new LabPacing()
const profileNames:Record<Quality,string>={auto:'Auto',fluid:'Fluide',sharp:'Net'}
let eco=false
const detailNames=['Rue • stationnement','Fin de journée']
function setQuality(q:Quality){
 quality=q;scale=1;pacing.reset()
 eco=q==='fluid'||q==='auto'&&autoEconomy
 for(const n of detailNames){const detail=scene.getObjectByName(n);if(detail)detail.visible=!eco}
 $('quality').textContent=profileNames[q]
 $('quality').setAttribute('aria-label','Qualité graphique : '+profileNames[q])
 resize()
}
let footProfile={...defaultFootProfile}
try{footProfile=readFootProfile(localStorage)}catch{}
let scale=1,wide=false,slow=1,preferred:Side=footProfile.dominantFoot
let drawnW=0,drawnH=0,drawnRatio=0
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 const hard=quality==='sharp'?(mobile?1.4:1.75):quality==='fluid'?(mobileFlow?.72:.78):mobileFlow?.87:mobile?1:1.55
 if(!w||!h)return
 const ratio=Math.max(.52,scale*Math.min(devicePixelRatio,hard,Math.sqrt(1050000/(w*h))))
 if(fluidView&&w===drawnW&&h===drawnH&&ratio===drawnRatio)return
 if(fluidView){drawnW=w;drawnH=h;drawnRatio=ratio;renderer.setDrawingBufferSize(w,h,ratio)}
 else{renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)}
 const aspect=w/h
 if(cam.aspect!==aspect){cam.aspect=aspect;cam.updateProjectionMatrix()}
}
window.addEventListener('resize',resize);resize()
function texture(size:number,draw:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d')!)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
const ballMesh=new T.Mesh(new T.SphereGeometry(radius,24,16),createLabBallMaterial())
scene.add(ballMesh)
const shadowMap=texture(64,g=>{const gr=g.createRadialGradient(32,32,1,32,32,32);gr.addColorStop(0,'#100d17b0');gr.addColorStop(1,'#100d1700');g.fillStyle=gr;g.fillRect(0,0,64,64)})
const shadows=[1.25,.43,.33,.33].map((s,i)=>{
 const m=new T.Mesh(new T.PlaneGeometry(s,i===0?.8:s),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}))
 m.rotation.x=-Math.PI/2;scene.add(m);return m
})
const defense=new LabDefense()
let workshop:LabControlsMode='adaptive',rollSpin=0,flight=null as {kind:AerialKind;x:number;z:number;ends:number;starts:number}|null
let airSerial=0,airMemo=new T.Vector3(),airMemoSerial=-1
let gripNow=0,labAction:null|{kind:string;time:number;vx:number;vy:number;vz:number;spin?:number;error?:number}=null
const actionBallPrevious=new T.Vector3(),aerialSurface=new T.Vector3()
type Plan={slowContact?:boolean;dominantCarry?:boolean;ticket?:TouchTicket;walk?:boolean;secureWalk?:boolean;possession?:boolean;microTurn?:boolean;landing?:{x:number;z:number;yaw:number};carryLane?:Side;tight?:number;strike?:StrikeStyle;defense?:DefenseContact;resume?:boolean;adaptive?:boolean;receive?:ReceiveGesture,cut:number,pivot:boolean,side:Side,surface:Surface,age:number,hold:number,hit:boolean,yaw:number,point:T.Vector3,dirX:number,dirZ:number}
type Hit={bodyLateral?:number;requestX?:number;requestZ?:number;exitDir?:{x:number;z:number};action?:string;intentionalFine?:boolean;exit?:number;pivot:boolean,time:number,side:Side,surface:Surface,error:number,alignment:number,bootGap?:number,gap:number,speed:number,deltaV:number}
const events:Hit[]=[]
let actor:ReturnType<typeof createActor>, world:R.World, body:R.RigidBody
let poses:ReturnType<typeof poseBuffer>[]=[],shielding=false
let astraFrame:AstraFrame|undefined,astraBeat=0,astraFeintAt=-2,astraFeintMirror=false,astraPhaseBefore=0
let astraSkin:ReturnType<typeof bindAstra>|undefined
let debug:ReturnType<typeof createDribbleDebug>|undefined
let finesse=0,loadedSide:Side|0=0
let limbs:LimbColliders, rivalLimbs:LimbColliders|undefined, ballCollider:R.Collider
const previous=new T.Vector3()
let messageUntil=0,shieldTime=0,viewDistance=0
type ReceiveAttempt={until:number; intentAt:number; stick:Input; sideX:number; sideZ:number; arrived?:number; late?:boolean}
let receiveMode=false, attempt:ReceiveAttempt|undefined
const receiveSettings={...defaults}
let receiveReport: {kind:string; gesture:ReceiveGesture; surface:Surface; timing:string; offset:number; speed:number; risk:number; vx:number; vz:number; time:number; prep:number; side:Side; gap:number; error:number; alignment:number}|undefined
let receiveMiss=false, receiveLaunches=0
const select=(id:string)=>$(id) as HTMLSelectElement
function feed(){
 if(!receiveMode||attempt)return
 reset()
 const dir=select('feed-side').value
 const sideX=dir==='front'?1:dir==='back'?-1:.57
 const sideZ=dir==='left'?-1:dir==='right'?1:0
 const norm=Math.hypot(sideX,sideZ), dx=sideX/norm,dz=sideZ/norm
 const speed=select('feed-speed').value
 const flight=speed==='bounce'
 const v=speed==='fast'?7.8:flight?5.0:5.0
 const length=speed==='fast'?4.25:flight?3.15:2.72
 body.setTranslation({x:player.x+dx*length,y:flight?.26:radius+.001,z:player.z+dz*length},true)
 body.setLinvel({x:-dx*v,y:flight?2.45:0,z:-dz*v},true);receiveLaunches++
 syncBall();previous.set(ball.x,ball.y,ball.z);ballReady=false
 if(trainingDuel&&duel){
  const d=duel.defender
  Object.assign(d,{x:player.x+.25,z:dz>.4?-1.35:1.35,vx:0,vz:0})
  duel.actor.root.position.set(d.x,0,d.z);rivalLimbs?.reset();poses.forEach(k=>k.save())
 }
 attempt={until:time+1.42,intentAt:-2,stick:{x:0,z:0},sideX:dx,sideZ:dz}
 $('receive-result').textContent='Ballon en route'
 $('feed').setAttribute('disabled','')
}
function finishReception(label:string){
 attempt=undefined
 if(plan&&!plan.hit&&plan.receive)plan=null
 $('receive-result').textContent=label
 $('feed').removeAttribute('disabled')
}
function workshopText(){
 return workshop==='finish'?'Choisis un tir et une passe. Donne une direction au joystick ou glisse sur le bouton.'
 :workshop==='lab-defense'?'Crabe pour contenir, Tacle ou Glissé à portée, Intercepter sur une passe entrante.'
 :workshop==='aerial'?'Choisis la hauteur du service. Appuie sur Tête ou Amortir juste avant le contact.'
 :'Plus le joystick est incliné, plus le ballon est libre. Toucher fin garde la feinte sans aucune assistance au ballon.'
}
function setWorkshop(mode:LabControlsMode){
 workshop=mode
 if(receiveMode)setReceive(false)
 controls.setLabMode(mode);reset()
 ;(select('lab-workshop') as HTMLSelectElement).value=mode
 document.querySelectorAll<HTMLElement>('[data-workshop]').forEach(x=>x.hidden=x.dataset.workshop!==mode)
 $('workshop-instructions').textContent=workshopText()
 $('tip').textContent=workshopText()
 $('lab-subtitle').textContent=mode==='finish'?'TIRS ET PASSES':mode==='lab-defense'?'DÉFENSE':mode==='aerial'?'JEU AÉRIEN':labTitle
}
function airbornePad(kind:AerialKind,yaw:number,side:Side=preferred){
 const key=kind==='chest'?'chest':kind==='knee'?(side===1?'left_lower_leg':'right_lower_leg'):'head'
 const joint=actor.root.getObjectByName(key)!
 const point=joint.getWorldPosition(aerialSurface)
 point.x+=Math.sin(yaw)*(kind==='chest'?.107:kind==='knee'?.092:.111)
 point.z+=Math.cos(yaw)*(kind==='chest'?.107:kind==='knee'?.092:.111)
 point.y+=kind==='chest'?.041:kind==='knee'?.018:.112
 return point
}
function serveNew(kind:'defense'|AerialKind){
 reset()
 $('skills-panel').hidden=true
 $('workshop').setAttribute('aria-expanded','false')
 if(kind==='defense'){
  body.setTranslation({x:player.x+2.39,y:radius+.001,z:player.z+.12},true)
  body.setLinvel({x:-6.3,y:0,z:0},true)
 }else{
  const target=airbornePad(kind,actor.root.rotation.y)
  const duration=.46
  const vy=1.38
  body.setTranslation({x:target.x+2.50,y:target.y+(kind==='knee'?.15:.07)-vy*duration+4.905*duration*duration,z:target.z+.025},true)
  body.setLinvel({x:-5.40,y:vy,z:-.035},true)
 }
 syncBall();previous.set(ball.x,ball.y,ball.z);ballReady=false
}
function setReceive(on:boolean){
 if(on&&workshop!=='adaptive'){workshop='adaptive';controls.setLabMode('adaptive');select('lab-workshop').value='adaptive'}
 receiveMode=on;controls.suspendDual(on);document.body.classList.toggle('receiving',on);$('receive').setAttribute('aria-pressed',String(on))
 $('receive-panel').hidden=!on
 $('lab-subtitle').textContent=on?'ATELIER PREMIÈRE TOUCHE':labTitle
 reset()
}
let shoulder=new Shoulder();heading.reset();closeStep.reset()
let neutral=0,axisX=1,axisZ=0,lastCut=-2,inside:Side|0=0
let entrySpeed=0,exitSide=0
let shownImpact:{side:Side;at:number;strongWalk?:boolean}|undefined
let plan:Plan|null=null,recovery=0,collect=0,time=0,cooldown=0,snap=true,failed=0
let lastGap=0,peakGap=0,positionUpdates=0,freeSteps=0
 let cutFromX=0,cutFromZ=0,cutUntil=0,cutSide=0
let arcX=0,arcZ=0,arcRate=0,arcHold=0,arcSign:Side=1,arcUntil=0
const primaryCapability={...labCapability,weakFoot:footProfile.weakFootRating/100}
const dualCapability={...primaryCapability}
let stamina=1
let buttonFeints=0,techCode=0,techCombo=0,techCount=0,defenseInUse=false
let queuedFeint:Side|0=0,queuedUntil=0
let labAttacking=true
let handover:'player'|'rival'|null=null,zoneControl=0,settledAt=-10,fineStanding=0
let sweepFineBoot=false,sweepCloseBoot=false,guardedLimbPose=false,solidBootHits=0,microNudges=0,lastMicroNudge=0
const fineForward={x:1,z:0}
let anchoredFine=false,anchorTime=0
let visualSpeed=0,speedFX=0,sprintFrame=false,latestSpeed=0,previousFx=-1
const groundFlow=document.querySelector<HTMLElement>('#ground-flow')
let cueUntil=0,cueBeat=-1,cueX=0,cueZ=0,cueMag=0,cueUX=0,cueUZ=0,exitUntil=0,boostUntil=0,fineExits=0
let firstFineSupport:Side|0=0
let slowTurnX=0,slowTurnZ=0,slowTurnRate=0,slowSpinTicks=0
let closeThumbX=0,closeThumbZ=0,fullTurnUntil=0,sideIntentUntil=0,closePivotUntil=0
const center=new T.Vector3(),pad=new T.Vector3(),normal=new T.Vector3(),offset=new T.Vector3()
const focus=new T.Vector3(),eye=new T.Vector3()
const practice=new URLSearchParams(location.search).has('test')
const label:Record<Surface,string>={laces:'Cou-de-pied',inside:'Intérieur',outside:'Extérieur',sole:'Semelle'}
function syncBall(){
 const b=body.translation(),v=body.linvel()
 ball.x=b.x;ball.y=b.y;ball.z=b.z;ball.vx=v.x;ball.vy=v.y;ball.vz=v.z
}
function reset(){
 if(stagedNoBall)body.setEnabled(true)
 stagedNoBall=false;referenceMotion=undefined;masteryLast=undefined;masteryTouches=0;strideTrace=undefined;strideCount=0
 continuingBody.reset();supportPlanner.reset();touchPlanner.reset();contactResolver.reset();contactJournal.reset();contactTick=0;continuousImpulseCount=0;visualContactTime=-10;replay=undefined;replayPaused=false;replayEnded=false;replayTick=0;viewStamp=-1;if(replayLabel)replayLabel.textContent='Jeu libre'
 shownImpact=undefined
 stamina=1
 buttonFeints=techCode=techCombo=techCount=0;defenseInUse=false
 queuedFeint=0;queuedUntil=0;feintSteps.reset()
 closeThumbX=closeThumbZ=fullTurnUntil=sideIntentUntil=closePivotUntil=slowTurnX=slowTurnZ=slowTurnRate=slowSpinTicks=0
 astraFrame=undefined;astraBeat=0;astraFeintAt=-2;astraPhaseBefore=0;astraSkin?.reset()
 shielding=false;shieldTime=messageUntil=0;viewDistance=0;hudGap=0;lead.set(0,0,0)
 defense.reset();flight=null;rollSpin=0;labAction=null;gripNow=0;airMemoSerial=-1
 attempt=undefined;receiveReport=undefined;receiveMiss=false;receiveLaunches=0;
 if(receiveMode){$('receive-result').textContent='Prêt';$('feed').removeAttribute('disabled')}
 shoulder=new Shoulder();heading.reset();closeStep.reset()
 adapt.reset();fineAppuis.reset();bodyStyle.reset();vertical.reset();shoulderFeint.reset();finesse=0;loadedSide=0;debug?.reset();controls.reset();plan=null;time=cooldown=failed=peakGap=positionUpdates=freeSteps=0;events.length=0
 neutral=0;lastCut=-2;inside=0;axisX=1;axisZ=0
 handover=receiveMode||workshop==='aerial'||workshop==='lab-defense'?null:'player'
 labAttacking=workshop!=='lab-defense'
 controls.setLabContext(labAttacking,handover==='player')
 zoneControl=0;fineStanding=0;settledAt=handover==='player'?0:-10;visualQuietPlant=sweepFineBoot=sweepCloseBoot=guardedLimbPose=false;solidBootHits=0;microNudges=lastMicroNudge=0
  cutFromX=cutFromZ=cutUntil=cutSide=0
 lastGap=.43;collect=recovery=0;arcX=arcZ=arcRate=arcHold=arcUntil=0;arcSign=1;arcAppuis.reset();finePhrasing.reset();fineSession.reset()
 anchoredFine=false;anchorTime=0;speedFX=visualSpeed=latestSpeed=0;sprintFrame=false;previousFx=-1
 cueUntil=exitUntil=boostUntil=fineExits=0;cueBeat=-1;firstFineSupport=0
 Object.assign(player,{x:-9,z:0,vx:0,vz:0,fx:1,fz:0,action:'idle',actionTime:0})
 body.setTranslation({x:-8.57,y:radius+.001,z:.045},true)
 body.setLinvel({x:0,y:0,z:0},true);body.setAngvel({x:0,y:0,z:0},true)
 body.setRotation({x:0,y:0,z:0,w:1},true);positionUpdates++
 syncBall();snap=true
 actor.root.position.set(player.x,0,player.z)
 actor.update(step,0,'idle',0,0,{player,ball,snap:true,restartCycle:true,quality:2});actor.root.updateMatrixWorld(true)
 focus.set(player.x,.75,player.z)
 if(duel){
  duel.actor.root.visible=trainingDuel;duel.reset(ball)
  if(trainingDuel&&workshop==='lab-defense'&&!receiveMode){
   duel.carrying=true
   body.setTranslation({x:duel.defender.x-.37,y:radius+.001,z:.045},true)
   syncBall();lastGap=Math.hypot(ball.x-player.x,ball.z-player.z)
  }
 }
 limbs.reset();rivalLimbs?.setEnabled(trainingDuel);if(trainingDuel)rivalLimbs?.reset()
 $('tip').textContent=receiveMode?'Lance une passe. Avant le contact : dose le stick au contact. Neutre : amorti. Côté : intérieur ou extérieur. Arrière : tiré semelle.':trainingDuel?'Dépasse le défenseur vers la droite en gardant la balle.':adaptive?(bodyMode?(floatingStick?'Petit cercle : conduite serrée. Plus loin : course. Bord maintenu : sprint.':'En mouvement : tape sur Toucher fin. Retape pour annuler. Sur place : maintiens.'):'Dose le stick. Maintiens Toucher fin pour les petits appuis, puis passe au Sprint.'):'Feinte en course : demi-stick de côté, puis à fond de l’autre côté.'
 previous.set(ball.x,ball.y,ball.z);poses.forEach(k=>k.save())
 $('touch').textContent='—'
 render(1)
}
function tick(input:Input){
 if(profileMode==='no-tick')return
 if(profileMode==='no-dribble')input=profileNeutral

 if(foundation)contactTick++
 if(practice&&compareContacts)labContactTrace={}
 time+=step;cooldown=Math.max(0,cooldown-step)
 actionBallPrevious.set(ball.x,ball.y,ball.z)
 const beforeBallX=ball.vx,beforeBallY=ball.vy,beforeBallZ=ball.vz
 const rapierAt=profiler?.start()??-1
 if(profileMode!=='no-rapier')world.step()
 profiler?.end('rapier',rapierAt)
 syncBall()
 const driveAt=profiler?.start()??-1
 const physicalManifold=(sweepFineBoot||sweepCloseBoot)&&limbs.bootContact(ballCollider)
 if(physicalManifold||guardedLimbPose){
  // A CCD hit can already have separated by the end of the fixed step.
  // Limit only the velocity added by kinematic posing during this step;
  // the previous velocity already contains any deliberate ball touch.
  // Do not turn the IK foot's swept speed into a kick. Limit only the
  // extra velocity from a real boot manifold; no impulse without contact.
  const x=ball.vx-beforeBallX,z=ball.vz-beforeBallZ
  const d=Math.hypot(x,z),cap=sweepCloseBoot?.17:sweepFineBoot?.21:.12,scale=d>cap?cap/d:1
  // A real leg impact may stop or deflect a fast incoming ball. Preserve
  // that change of direction; only cap speed created by kinematic posing.
  const ax=contactV2?ball.vx:beforeBallX+x*scale,az=contactV2?ball.vz:beforeBallZ+z*scale
  const horizontal=Math.hypot(ax,az),oldPace=Math.hypot(beforeBallX,beforeBallZ)
  const ceiling=contactV2?Math.max(sweepCloseBoot?.68:.43,oldPace+cap):Math.max(sweepCloseBoot?.68:.43,oldPace)
  const bound=Math.min(1,ceiling/Math.max(.001,horizontal))
  const ay=Math.min(ball.vy,Math.max(.082,beforeBallY))
  if(!contactV2&&scale<1||bound<1||ay<ball.vy){
   const mass=body.mass()
   body.applyImpulse({x:mass*(ax*bound-ball.vx),y:mass*(ay-ball.vy),z:mass*(az*bound-ball.vz)},true)
   syncBall()
  }
  if(physicalManifold&&d>.018){if(sweepCloseBoot)solidBootHits++;else{microNudges++;lastMicroNudge=Math.min(cap,d)}}
 }
 const p=player
 if(attempt){
  const prev=attempt.stick
  const old=Math.hypot(prev.x,prev.z),m=Math.hypot(input.x,input.z)
  const changed=(m>.12)!==(old>.12) || Math.abs(m-old)>.28 || (m>.12&&old>.12&&(input.x*prev.x+input.z*prev.z)/(m*old)<.84) ||
   !!input.shield!==!!prev.shield || !!input.brake!==!!prev.brake
  if(changed)attempt.intentAt=time
  attempt.stick={...input}
  if(attempt.arrived!==undefined&&!attempt.late&&m>.12&&!input.brake&&time-attempt.arrived<=.105){
   // A late movement is a real second contact while the cushioned ball is nearby.
   // Never retrospectively reapply force at the first contact.
   attempt.late=true;attempt.until=time+.18
   if(plan?.receive&&plan.hit)plan=null
  }
  if(time>attempt.until){
   if(receiveReport)finishReception(attempt.late?'Trop tard pour réorienter':'Amorti · dans les pieds')
   else {receiveMiss=true;finishReception('Ballon non contrôlé')}
  }
 }
 const receiving=!!attempt&&receiveSettings.variant==='oriented'
 const magnitude=clamp(Math.hypot(input.x,input.z),0,1)
 const rival=trainingDuel?duel:undefined
 const dualPlay=dualMobile&&!receiveMode&&workshop!=='aerial'
 const supportContext=dualPlay&&labAttacking&&handover!=='player'
 const underDefense=dualPlay&&!labAttacking
 const defenseWorkshop=skillDrills&&!receiveMode&&workshop==='lab-defense'
 const aerial=skillDrills&&!receiveMode&&workshop==='aerial'
 const finish=skillDrills&&!receiveMode&&(workshop==='finish'||dualPlay&&labAttacking)
 const defensive=defenseWorkshop||underDefense&&!!(input.tackle||input.jockey||input.slide||input.intercept||defenseInUse)
 const defending=defensive?defense.sample(step,{x:input.x,z:input.z,jockey:input.jockey,
  tackle:input.slide?'slide':input.tackle?'stand':undefined,upgradeStand:input.dualSlide,intercept:input.intercept||undefined,
  focusX:rival?.defender.x,focusZ:rival?.defender.z},p,ball):null
 defenseInUse=!!defending&&(defending.action==='stand'||defending.action==='slide'||defending.action==='intercept')
 if(input.dualSlide&&defending?.action==='slide'&&plan?.defense?.kind==='stand'&&!plan.hit)plan=null
 if(input.call&&supportContext){
  labAction={kind:'appel',time,vx:0,vy:0,vz:0}
  $('touch').textContent='Appel de balle'
 }
 if(input.techGesture&&!receiveMode&&!aerial&&handover==='player'&&!input.sprint){
  techCode=input.techGesture;techCombo=input.techCombo??0;techCount++
 }
 if(aerial&&(input.header||input.cushion)){
  flight={kind:input.header?'header':select('cushion-style').value as AerialKind,
   x:input.x,z:input.z,starts:time,ends:time+.56};airSerial++
 }
 if(flight&&time>flight.ends)flight=null
 const rawLength=Math.hypot(input.x,input.z)
 if(firstAppui&&rawLength>secureDead&&rawLength<.247&&!input.sprint){
  const x=input.x/rawLength,z=input.z/rawLength
  const shift=x*closeThumbX+z*closeThumbZ
  if(shift<-.65){fullTurnUntil=time+.47;sideIntentUntil=0}
  else if(Math.abs(closeThumbX)+Math.abs(closeThumbZ)>.9&&shift<.80)sideIntentUntil=time+.22
  closeThumbX=x;closeThumbZ=z
 }else closeThumbX=closeThumbZ=0
 const microIntent=nearPossession&&rawLength>secureDead&&rawLength<.247&&!receiveMode&&!defensive&&!aerial&&!input.brake&&!input.sprint
 const wasMovingFine=fineSession.moving
 const entryGap=Math.hypot(ball.x-p.x,ball.z-p.z)
 const entryAhead=((ball.x-p.x)*input.x+(ball.z-p.z)*input.z)/Math.max(.001,rawLength)
 const fineEligible=handover==='player'||entryGap<(ballFirst?1.12:.72)&&entryAhead>.23&&ball.y<.183&&
  Math.hypot(ball.vx,ball.vz)<Math.max(1.9,Math.hypot(p.vx,p.vz)+.75)&&!rival?.carrying
 const disallowMovingFine=ballFirst&&rawLength>.345&&!fineEligible

 if(input.fineRelease)fineSession.finish(false)
 let fineActive=besideFine?fineSession.step(step,{tap:!!input.fineTap,held:!!input.fine,
  move:rawLength>(microIntent?secureDead:tuning.appuiDead),
  beats:vertical.pose.beats,rate:tuning.fineSteps,
  interrupt:!bodyMode||receiveMode||defensive||aerial||!!input.sprint||!!input.brake||disallowMovingFine&&!wasMovingFine}):!!input.fine
 if(besideFine&&fineSession.moving&&!wasMovingFine){
  vertical.beginPhrase()
  finePhrasing.reset()
  anchorTime=time
  anchoredFine=ballFirst&&rawLength>.335&&fineEligible&&entryAhead>.10&&ball.y<.21
  if(anchoredFine){fineForward.x=input.x/rawLength;fineForward.z=input.z/rawLength}
 }
 if(besideFine&&fineActive&&fineSession.moving&&time<cueUntil&&!input.sprint&&!input.brake&&
  handover==='player'&&rawLength>=.133&&ball.y<.172&&Math.hypot(ball.x-p.x,ball.z-p.z)<.55){
   const dx=input.x/rawLength,dz=input.z/rawLength
   const correct=dx*cueX+dz*cueZ>.57
   const renewed=rawLength>cueMag+.043||dx*cueUX+dz*cueUZ<.955
   if(correct&&renewed){
    fineSession.finish(!!input.fine);fineActive=false;cueUntil=0;exitUntil=time+.285
   }
 }
 const freeBody=bodyMode&&!receiveMode&&fineActive
 if(!freeBody){cueUntil=0;cueBeat=-1;firstFineSupport=0;anchoredFine=false}
 else if(besideFine&&input.fineTap){
  // The foot already bearing weight decides the exit. If both are down,
  // use the lower boot; an exact tie falls to the natural support foot.
  const feet=actor.feet
  firstFineSupport=loadedSide||(Math.abs(feet[0].y-feet[1].y)>.006?(feet[0].y<feet[1].y?1:-1):preferred===1?-1:1)
 }
 if(input.brake||input.sprint||handover==='rival'){exitUntil=boostUntil=0}
 shielding=!freeBody&&!!input.shield&&!input.brake&&!rival?.carrying&&Math.hypot(ball.x-p.x,ball.z-p.z)<.83
 shieldTime=shielding?shieldTime+step:0
 const phys=input.analogMovement?controls.readPaceProfile():undefined
 const capability=phys?dualCapability:primaryCapability
 if(phys&&(capability.precision!==phys.controle||capability.dexterity!==phys.dribble)){
  capability.precision=phys.controle;capability.dexterity=phys.dribble
 }
 const profile=adaptive&&!receiveMode&&!shielding?adapt.sample(step,besideFine?{...input,fine:fineActive}:input,tuning,capability):undefined
 if(phys&&profile){
  stamina=clamp(stamina+step*(input.sprint?-.054/phys.enduranceFactor:.083*phys.enduranceFactor),0,1)
  profile.speed*=phys.speedFactor*(input.sprint?1-.13*smoothstep(1-stamina,.42,1):1)
  profile.acceleration*=phys.accelerationFactor
 }

 if(adaptive&&!profile)adapt.reset()
 finesse=profile?.fine??0
 const fineMovement=verticalMode&&freeBody&&!!profile&&!input.sprint&&!input.brake
 const microMagnitude=clamp(rawLength*tuning.sensitivity,0,1)
 const ux=microIntent||fineMovement&&microMagnitude>tuning.appuiDead?input.x/rawLength:profile?.active?profile.x:magnitude>.05?input.x/magnitude:p.fx
 const uz=microIntent||fineMovement&&microMagnitude>tuning.appuiDead?input.z/rawLength:profile?.active?profile.z:magnitude>.05?input.z/magnitude:p.fz
 const vx=p.vx,vz=p.vz,speed=Math.hypot(vx,vz)
 const manualSafe=sharpFeint&&labAttacking&&handover!=='rival'&&!rival?.carrying&&!receiveMode&&!defensive&&!aerial&&
  !input.brake&&!input.shoot&&!input.pass&&!input.cross&&!plan?.strike
 if(!manualSafe){queuedFeint=0;shoulderFeint.pose.manual=false}
 if((input.techFeint===1||input.techFeint===-1)&&manualSafe){
  const last=events.at(-1)
  if(handover==='player'||last&&!last.action&&time-last.time<.5){
   queuedFeint=input.techFeint;queuedUntil=time+.20
  }
 }
 if(queuedFeint&&time>queuedUntil)queuedFeint=0
 if(queuedFeint&&manualSafe&&entryGap<Math.min(1.05,.74+speed*.11)&&ball.y<.245&&
    shoulderFeint.flick(queuedFeint===1?-1:1,speed)){
  ++buttonFeints
  $('touch').textContent=queuedFeint===1?'Feinte de corps · droite':'Feinte de corps · gauche'
  feintSteps.start(actor.feet,heading.yaw);fineSession.finish(false);queuedFeint=0
  if(!plan?.strike&&!plan?.defense&&!plan?.receive){plan=null;collect=recovery=0;cooldown=0}
 }
 const feint=sharpFeint&&!receiveMode?shoulderFeint.step(step,freeBody&&!input.brake&&!input.sprint,
  input.x*tuning.sensitivity,input.z*tuning.sensitivity,heading.yaw,speed,tuning):undefined
 const playingManual=!!feint?.manual
 const flex=bodyMode?bodyStyle.step(step,freeBody,ux,uz,profile?.active?profile.m:0,vx,vz,heading.yaw,tuning):undefined
 const speedModifier=freeBody&&profile&&!input.sprint?bodyStyle.pace/(1-.46*profile.fine):1
 const baseSpeed=profile?profile.speed*speedModifier:input.brake?0:magnitude*(receiving?0:shielding?1.48:input.sprint?5.5:3.75)
 const micro=fineMovement?appuiIntent(anchoredFine?Math.min(microMagnitude,.235):microMagnitude,tuning,baseSpeed):undefined
 const tinySpeed=microIntent?clamp((rawLength-secureDead)*1.62+.023*smoothstep(rawLength,secureDead,.049),0,.37)*(freeBody?.70:1):0
 const baseIntent=Math.max(tinySpeed,anchoredFine?Math.min(1.3,baseSpeed):micro?micro.speed:baseSpeed)
 const takeoff=!freeBody&&boostUntil>time?clamp((boostUntil-time)/.16,0,1):0
 const desiredSpeed=playingManual?Math.min(baseIntent,1.58):baseIntent*(1+takeoff*.135)+takeoff*Math.min(.125,baseIntent*.26)
 const resume=(!!flex?.restart||exitUntil>time)&&(!!profile?.active||microIntent)
 if(freeBody||flex?.justReleased){
  // Cancel both windup and follow-through. No carry assistance survives
  // the edge of F1; only the real colliders keep interacting with the ball.
  plan=null;collect=recovery=0;inside=0;cooldown=0
 }
 const noGather=playingManual||freeBody||resume||defensive||aerial
 const carryAssist=skillDrills&&!noGather&&!receiveMode&&!input.sprint&&!input.brake&&!input.shield&&!rival?.carrying?gripStrength(microMagnitude):0
 const gripWanted=legacyCarry?carryAssist:0
 const tightAssist=!legacyCarry&&desiredSpeed>.06?carryAssist:0
 if(gripWanted>.74&&plan&&!plan.hit&&!plan.strike&&!plan.receive&&!plan.defense)plan=null
 const gait=profile?.gait
 if(gait&&flex&&flex.pose.weight>.025){
  const slow=1-smoothstep(speed,1.66,4.4)
  gait.weight=Math.max(gait.weight,flex.pose.weight*(.36+.55*slow))
  gait.fine=Math.max(gait.fine,flex.pose.weight*(.34+.42*slow))
  gait.strideMin*=flex.stride;gait.strideMax*=flex.stride
  gait.cadence*=flex.cadence
 }
 const gapX=ball.x-p.x,gapZ=ball.z-p.z,gap=Math.hypot(gapX,gapZ)
 const ballSpeed=Math.hypot(ball.vx,ball.vz)
 if(nearPossession){
  if(rival?.carrying){handover='rival';if(workshop!=='finish')labAttacking=false}
  else if(handover==='rival'||handover==='player'&&(gap>(ballFirst&&!input.sprint&&desiredSpeed<2.02&&speed<2.25&&ball.y<.24&&ballSpeed<2.65?1.0:ballFirst&&!input.sprint&&rawLength>.335?1.13:.76)||ball.y>.23||
   ballSpeed>2.65&&ballSpeed>speed+(ballFirst&&!input.sprint&&rawLength>.335?1.40:.98)))handover=null
 }
 const zone=nearPossession&&skillDrills&&!noGather&&!receiveMode&&!shielding&&!input.sprint&&!input.brake&&
  !rival?.carrying&&ball.y<.182&&gap<.69&&ballSpeed<1.6&&speed<1.82?
  possessionWeight(rawLength,secureDead):0
 const fineZone=nearPossession&&freeBody&&handover==='player'&&!rival?.carrying&&!receiveMode&&!defensive&&!aerial&&
  !besideFine&&desiredSpeed>.035&&!input.sprint&&!input.brake&&ball.y<.168&&gap<.62&&ballSpeed<.78?
  possessionWeight(rawLength,secureDead):0
 const standGoal=besideFine&&fineMovement&&handover==='player'&&!rival?.carrying&&!defensive&&!aerial&&
  ball.y<.17&&ballSpeed<.91&&gap<.65?1-smoothstep(rawLength,.345,.382):0
 if(standGoal>.01&&fineStanding<.015&&!anchoredFine){fineForward.x=p.fx;fineForward.z=p.fz}
 fineStanding=freeBody?T.MathUtils.damp(fineStanding,standGoal,standGoal>.01?18:22,step):0
 // Idle feints can keep a visibly wider stance; only a directional input
 // actually requests a step beside the ball. Losing possession releases it.
 const standLimit=standGoal*fineStanding
 const anchor=anchoredFine&&freeBody&&!rival?.carrying&&ball.y<.22&&gap<1.38
 const approachDot=(gapX*ux+gapZ*uz)/Math.max(.035,gap)
 const frontBlend=smoothstep(rawLength,.30,.405)
 const carryFront=ballFirst&&!receiveMode&&!defensive&&!aerial&&!input.sprint&&!input.brake&&!shielding&&!freeBody&&
  frontBlend>.025&&gap<.93&&ball.y<.182&&approachDot>.46&&!rival?.carrying&&(handover==='player'||fineEligible)

 zoneControl=Math.max(zone,fineZone,standLimit)
 const keep=zone>.035
 const coupled=connectedCarry&&keep&&!resume&&handover==='player'?clamp(Math.sqrt(zone)*1.13,0,1):0
 const footBias=1-.58*smoothstep(capability.weakFoot,.75,.98)
 const walking= pacedWalk&&nearPossession&&!noGather&&!receiveMode&&!shielding&&!input.sprint&&!input.brake&&
  handover==='player'&&desiredSpeed>.024&&desiredSpeed<1.67&&ball.y<.182&&gap<.74&&ballSpeed<2.1
 const retainWalk=ballFirst&&pacedWalk&&nearPossession&&handover==='player'&&!noGather&&!receiveMode&&
  !input.sprint&&!input.brake&&desiredSpeed<=2.02&&speed<2.25&&gap<.81&&ball.y<.234&&ballSpeed<2.65
 const walkWeight=walking?1-.52*smoothstep(rawLength,.24,.64):0
 const canArc=newMicroCarry&&verticalMode&&!noGather&&!receiveMode&&!shielding&&!input.sprint&&!input.brake&&
  microMagnitude>=(microIntent?.041:tuning.appuiDead+.012)&&microMagnitude<.253&&desiredSpeed>.024&&speed<.85&&gap<.69&&ball.y<.185
 if(canArc&&Math.hypot(arcX,arcZ)>.9){
  const turn=Math.atan2(ux*arcZ-uz*arcX,ux*arcX+uz*arcZ)
  arcRate=T.MathUtils.damp(arcRate,clamp(turn/step,-9,9),16,step)
  if(Math.abs(arcRate)>.70){arcSign=arcRate>0?1:-1;arcHold=.245}
 }else arcRate=arcHold=0
 arcX=canArc?ux:0;arcZ=canArc?uz:0
 arcHold=Math.max(0,arcHold-step)
 const microTurn=canArc&&arcHold>0
 // Capture the thumb turn before the heading controller follows it.
 // This includes the slow walk just outside the original micro-stick arc.
 const trackSlowTurn=slowContact&&!noGather&&!shielding&&!receiving&&!input.brake&&!input.sprint&&
  rawLength>secureDead&&rawLength<=.36&&speed<1.17&&handover==='player'&&gap<.62&&ball.y<.166
 if(trackSlowTurn){
  let rate=0
  if(slowTurnX||slowTurnZ)rate=clamp(Math.atan2(ux*slowTurnZ-uz*slowTurnX,ux*slowTurnX+uz*slowTurnZ)/step,-9,9)
  slowTurnRate=T.MathUtils.damp(slowTurnRate,rate,26,step)
  // A maintained spin needs the existing pivot-on-appuis sequence. A single
  // hard change of direction is still a cut, not a spin.
  slowSpinTicks=Math.abs(rate)>3.8?Math.min(6,slowSpinTicks+1):Math.max(0,slowSpinTicks-2)
  slowTurnX=ux;slowTurnZ=uz
 }else slowTurnX=slowTurnZ=slowTurnRate=slowSpinTicks=0
 // The heading can rotate before the first playable appui. Keep the thumb's
 // original change of direction and consume it only on a real ground touch.
 if(liveCut&&trackSlowTurn&&contactV2&&!foundation&&!trainingDuel&&!receiveMode&&!freeBody&&!aerial&&
    rawLength>=.075&&rawLength<=(walkBetween?.34:.29)&&gap>.16&&gap<.54){
  const turn=cutFromX*uz-cutFromZ*ux
  if((cutFromX||cutFromZ)&&cutFromX*ux+cutFromZ*uz<.78&&Math.abs(turn)>.43){
   cutSide=-Math.sign(turn);cutUntil=time+.26
  }
  cutFromX=ux;cutFromZ=uz
 }else cutFromX=cutFromZ=cutUntil=cutSide=0
 const cutPending=cutUntil>time&&slowSpinTicks<3
 const slowTurnSignal=slowSpinTicks<4&&Math.abs(slowTurnRate)>.70?Math.sign(slowTurnRate):0
 const technical=!noGather&&!!profile?.active&&!input.sprint&&gap<.74&&(profile.fineRequested||profile.fine>.20||profile.gait.weight>.32)
 const delicate=technical&&(desiredSpeed<1.6||finesse>.38)
 const pathX=ballSpeed>.55?ball.vx/ballSpeed:p.fx,pathZ=ballSpeed>.55?ball.vz/ballSpeed:p.fz
 const cross=ux*pathZ-uz*pathX,alongPath=ux*pathX+uz*pathZ
 const sideChange=!noGather&&!receiving&&desiredSpeed>.25&&gap<.81&&time-(events.at(-1)?.time??-10)<.92&&
    !collect&&!recovery&&alongPath>-.49&&Math.abs(cross)>.35
 const fake=shoulder.update(step,magnitude,ux,uz,p.fx,p.fz,
  !noGather&&!input.sprint&&!input.brake&&speed>.65&&gap<.69&&!recovery&&!collect&&time-(events.at(-1)?.time??-10)<.84)
 // Keep the approach axis through a short sequence, even as the pelvis turns.
 neutral=desiredSpeed<.1?neutral+step:0
 if(time-lastCut>.74){axisX=p.fx;axisZ=p.fz;inside=0}
 const across=ux*axisZ-uz*axisX
 if(desiredSpeed>.2&&Math.abs(across)>.35&&gap<.85&&(sideChange||inside)){
  const next=across>0?-1:1
  if(next!==inside){lastCut=time;inside=next}
 }
 const transfer=inside&&time-lastCut<.47&&Math.abs(across)>.29&&across*inside<0&&desiredSpeed>.15?inside:0
 const intent=sideChange?cross:0
 const sharp=sideChange&&!input.sprint?smoothstep(1-alongPath,.14,.95):0
 let targetSpeed=desiredSpeed,moveX=ux,moveZ=uz
 if(keep||fineZone>.035||walkWeight>.1&&gap>.34){
  const lane=gapX*p.fz-gapZ*p.fx
  const side=Math.abs(lane)>.074?Math.sign(lane):preferred
  const guide=approachToKeep({x:ux,z:uz},{x:gapX,z:gapZ},gap,desiredSpeed,Math.max(keep?zone:fineZone*.32,walkWeight*.68),handover==='player',arcSign,side)
  moveX=guide.x;moveZ=guide.z;targetSpeed=guide.speed
 }else if(microTurn&&gap>.25&&gap<.62){
  const towardX=gapX/gap,towardZ=gapZ/gap
  const forwardIntent=ux*towardX+uz*towardZ
  const guide=forwardIntent>-.33?.42*smoothstep(gap,.27,.54):0
  moveX=ux+(towardX-ux)*guide;moveZ=uz+(towardZ-uz)*guide
  const len=Math.max(.1,Math.hypot(moveX,moveZ))
  moveX/=len;moveZ/=len
 }else if(delicate&&gap>.38&&gap<.74&&gapX*p.fx+gapZ*p.fz>-.15&&!(wideBootCarry&&tightAssist&&gap<.52&&alongPath>.90)){
  // Let the available foot finish approaching a rolling ball. Cap the
  // correction: a close tap remains a short displacement under the thumb,
  // and a sustained reversal never has to chase a ball in the wrong direction.
  const approachX=gapX/gap,approachZ=gapZ/gap
  const forwardIntent=ux*approachX+uz*approachZ
  const gather=smoothstep(gap,.39,.62)*(forwardIntent>-.40?.76:.36)
  const gx=ux+(approachX-ux)*gather,gz=uz+(approachZ-uz)*gather
  const len=Math.max(.07,Math.hypot(gx,gz))
  moveX=gx/len;moveZ=gz/len
  if(forwardIntent>.42){
   targetSpeed*=1+.17*gather
   // On entering finesse, finish the currently loaded step if the
   // ball is already rolling away. Decelerate on the first light contact.
   if(profile?.entry&&ballSpeed>speed+.22)targetSpeed=Math.max(targetSpeed,Math.min(speed,desiredSpeed+1.6*profile.entry))
  }
 }
 if(fineZone>.045&&gap>.02&&gap<.36){
  // Let the shoe reach around the ball; don't send the body's center
  // through it while the user is deliberately taking tiny steps.
  const rx=gapX/gap,rz=gapZ/gap
  const toward=(moveX*rx+moveZ*rz)*targetSpeed
  const room=Math.max(0,(gap-.183)*3.5)+Math.max(0,ball.vx*rx+ball.vz*rz)*.78
  const clip=Math.max(0,toward-room)*clamp(fineZone*1.35,0,1)
  const nudge=gap<.17?.052*clamp((.17-gap)/.10,0,1)*fineZone:0
  const x=moveX*targetSpeed-rx*(clip+nudge),z=moveZ*targetSpeed-rz*(clip+nudge)
  targetSpeed=Math.hypot(x,z);moveX=x/Math.max(.001,targetSpeed);moveZ=z/Math.max(.001,targetSpeed)
 }
 // A short preparation step, not a displacement or a force on the ball.
 // If a reachable ball is about to be overrun, shorten the stride during gathering.
 if(!microTurn&&!tightAssist&&!noGather&&!delicate&&desiredSpeed>0&&gap<.9&&gap>.20){
  // When the stick changes direction near the ball, finish the current step
  // towards it before planting. The stored stick direction still controls the kick.
  const approachX=gapX/gap,approachZ=gapZ/gap
  const difference=ux*approachX+uz*approachZ
  const gather=(plan&&!plan.hit?.88:Math.max(0, .86-difference)*.85)
  if(difference>-.35 && (speed>.3||plan)){
   const mx=ux*(1-gather)+approachX*gather,mz=uz*(1-gather)+approachZ*gather
   const len=Math.max(.001,Math.hypot(mx,mz))
   // Only the root's intended velocity is corrected.
   moveX=mx/len;moveZ=mz/len
  }
 }
 if(!noGather&&desiredSpeed>0&&gap<.65&&gapX*ux+gapZ*uz>-.12){
  const closing=(vx-ball.vx)*ux+(vz-ball.vz)*uz
  if(closing>1.3 && gap<.47)targetSpeed=Math.min(targetSpeed,Math.max(1.0,ball.vx*ux+ball.vz*uz+.9))
 }
 // Catch the rolling ball before a cut. The stick specifies the exit angle.
 recovery=Math.max(0,recovery-step)
 const dot=(gapX*ux+gapZ*uz)/Math.max(.01,gap)
 const recent=time-(events.at(-1)?.time??-10)<1.1
 if(!microTurn&&!tightAssist&&!noGather&&!delicate&&!receiving&&!recovery&&!collect&&desiredSpeed>.15&&dot<-.32&&gap<1.01&&
    (recent||gap<.55)&&gapX*p.fx+gapZ*p.fz>0){
  entrySpeed=speed;collect=.85
  if(plan&&!plan.hit)plan=null
 }
 if(collect){
  collect=Math.max(0,collect-step)
  if(desiredSpeed<.1||dot>.45||gap>1.3)collect=0
  else{
   moveX=gapX/Math.max(.03,gap);moveZ=gapZ/Math.max(.03,gap)
   const rolling=Math.max(0,ball.vx*moveX+ball.vz*moveZ)
   targetSpeed=clamp(rolling+(gap-.38)*6,0,Math.max(2.4,speed+.45))
  }
 }
 if(!microTurn&&sideChange&&!collect&&!delicate&&!tightAssist){
  // Take a short step towards the moving ball before pushing off across the old path.
  const approach=Math.max(.12,gap)
  moveX=gapX/approach;moveZ=gapZ/approach
  targetSpeed=clamp(ballSpeed+(gap-.33)*4,.65,Math.max(1.25,desiredSpeed*1.08))
  if(plan?.hit&&!plan.pivot&&plan.hold>.09)plan=null
  if(!plan)cooldown=0
 }
 // Reversing the stick during the previous pivot must not send the torso
 // away from a ball still travelling on the previous line.
 const replant=!microTurn&&!tightAssist&&!noGather&&!delicate&&recent&&desiredSpeed>.15&&gap<1.04&&gap>.22&&
   (dot<-.2||alongPath<-.5)&&!collect&&time-events.at(-1)!.time>.08
 if(replant){
  const approach=Math.max(.15,gap)
  moveX=gapX/approach;moveZ=gapZ/approach
  targetSpeed=clamp(ballSpeed+(gap-.32)*5,.35,Math.min(4.6,desiredSpeed+.95))
  if(recovery<.26)recovery=0
 }
 if(standLimit>.01&&desiredSpeed>.032){
  const wanted=fineStandVelocity({x:moveX*targetSpeed,z:moveZ*targetSpeed},{x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},gap,standLimit,fineForward,{x:ux,z:uz})
  targetSpeed=Math.hypot(wanted.x,wanted.z);moveX=wanted.x/Math.max(.001,targetSpeed);moveZ=wanted.z/Math.max(.001,targetSpeed)
 }
 if(walkWeight>.1&&gap<.28&&gap>.035&&!microTurn&&dot>.50){
  // Let the foot arrive without the hips running through the next contact.
  const rx=gapX/gap,rz=gapZ/gap
  const limit=Math.max(0,ball.vx*rx+ball.vz*rz)+.075+Math.max(0,gap-.205)*6
  const excess=Math.max(0,(moveX*rx+moveZ*rz)*targetSpeed-limit)*(.86*walkWeight)
  const x=moveX*targetSpeed-rx*excess,z=moveZ*targetSpeed-rz*excess
  targetSpeed=Math.hypot(x,z);moveX=x/Math.max(.001,targetSpeed);moveZ=z/Math.max(.001,targetSpeed)
 }
 if(coupled>.04&&gap<.65){
  const lateral=gapX*p.fz-gapZ*p.fx
  const side=dot<-.45?preferred:Math.abs(lateral)>.035?Math.sign(lateral):preferred
  const next=connectedWalkVelocity({x:moveX*targetSpeed,z:moveZ*targetSpeed},{x:ux,z:uz},
   {x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},gap,desiredSpeed,coupled*.84,-side)
  // Center the ball just outside the strong shoe without pushing it
  // sideways in the world. Ease off while a large cut is being loaded.
  const bias=clamp((lateral-preferred*.114)*1.38,-.16,.16)*coupled*footBias*
   (1-.76*smoothstep(Math.abs(arcRate),1.55,3.8))*smoothstep(ux*p.fx+uz*p.fz,.02,.78)
  next.x+=p.fz*bias;next.z-=p.fx*bias
  targetSpeed=Math.hypot(next.x,next.z);moveX=next.x/Math.max(.001,targetSpeed);moveZ=next.z/Math.max(.001,targetSpeed)
 }
 if(retainWalk&&desiredSpeed>.024&&coupled<.44){
  const next=retainSlowCarry({x:moveX*targetSpeed,z:moveZ*targetSpeed},{x:ux,z:uz},{x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},gap,preferred)
  const hold=(1-smoothstep(coupled,.15,.44))*(.45+.55*smoothstep(gap,.30,.52))
  const x=T.MathUtils.lerp(moveX*targetSpeed,next.x,hold),z=T.MathUtils.lerp(moveZ*targetSpeed,next.z,hold)
  targetSpeed=Math.hypot(x,z);moveX=x/Math.max(.001,targetSpeed);moveZ=z/Math.max(.001,targetSpeed)
 }
 if(sharp&&!collect&&!replant){
  // Load the supporting leg, keeping forward momentum until the foot arrives.
  targetSpeed*=1-sharp*.12
 }
 if(recovery)targetSpeed=Math.min(targetSpeed,Math.max(0,(.31-recovery)*10))
 // In this experiment a new direction moves the body now, rather than
 // waiting for the old ball corridor to finish. Keep ground reach and decel.
 const masteryHere=masteryLab&&!stagedNoBall&&!trainingDuel&&!receiveMode&&workshop==='adaptive'&&handover==='player'&&!freeBody&&!input.sprint&&!input.brake&&!shielding&&!defensive&&!aerial&&ball.y<.164&&gap<.59&&rawLength>secureDead
 const activeMastery=masteryHere&&masteryMode!=='reference'&&rawLength<.54&&speed<1.65
 if(activeMastery){
  const changed=1-smoothstep(ux*p.fx+uz*p.fz,.38,.96)
  const behind=smoothstep(-(gapX*ux+gapZ*uz),.019,.15)
  const departure=masteryMode==='options'?
    (1-.83*smoothstep(gap,.40-.06*behind,.55-.03*behind))*(1-(.24+.26*behind)*smoothstep(rawLength,.25,.38)):1
  const weight=masteryBlend(rawLength,speed)*(.20+.59*changed)*departure
  const x=T.MathUtils.lerp(moveX*targetSpeed,ux*desiredSpeed,weight)
  const z=T.MathUtils.lerp(moveZ*targetSpeed,uz*desiredSpeed,weight)
  const placed=masteryMode==='options'?masteryApproach({p,ball,bodyVelocity:{x:p.vx,z:p.vz},intent:{x:ux,z:uz},input:rawLength,yaw:actor.root.rotation.y,support:loadedSide,feet:actor.feet,bodyPace:speed},{x,z},{x:ball.vx,z:ball.vz}):{x,z}
  targetSpeed=Math.hypot(placed.x,placed.z)
  if(targetSpeed>.0001){moveX=placed.x/targetSpeed;moveZ=placed.z/targetSpeed}
 }
 let ax=moveX*targetSpeed-vx,az=moveZ*targetSpeed-vz
 const cutting=profile?.active&&speed>.65?clamp((1-(vx*ux+vz*uz)/speed)*.65,0,1):0
 if(profile&&input.sprint&&!collect&&!replant&&cutting>.4){
  // Brake into the cut. In sprint, conserve more momentum (risk) rather
  // than changing the movement vector at full speed on a single frame.
  const slow=1-cutting*(input.sprint?.34:.24)
  ax=moveX*targetSpeed*slow-vx;az=moveZ*targetSpeed*slow-vz
 }
 if(defending&&defending.action!=='none'){
  ax=defending.vx-vx;az=defending.vz-vz
 }
 const accelScale=defending&&defending.action!=='none'?1.65:profile?(desiredSpeed<speed||cutting>.48?profile.braking:profile.acceleration)/profile.inertia:1
 const acc=Math.hypot(ax,az),cap=(recovery>.27?24:replant?18:collect?15:desiredSpeed===0?16:shoulder.exit?12:9.8+sharp*1.6)*step*accelScale
 if(acc>cap){ax*=cap/acc;az*=cap/acc}
 p.vx+=ax;p.vz+=az
 if(anchor){
  const approach=clamp((gap-.39)*4,0,1.8)
  const next=loadedFineStep({x:p.vx+fineForward.x*approach,z:p.vz+fineForward.z*approach},fineForward,{x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},time-anchorTime,step)
  p.vx=next.x;p.vz=next.z
 }else if(carryFront){
  const next=keepBallAhead({x:p.vx,z:p.vz},{x:ux,z:uz},{x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},.225,step,10.4)
  p.vx=T.MathUtils.lerp(p.vx,next.x,frontBlend);p.vz=T.MathUtils.lerp(p.vz,next.z,frontBlend)
 }
 if(!anchor&&standLimit>.01&&desiredSpeed>.032&&gap<.53){
  const capped=fineStandVelocity({x:p.vx,z:p.vz},{x:gapX,z:gapZ},{x:ball.vx,z:ball.vz},gap,standLimit,fineForward,{x:ux,z:uz})
  p.vx=capped.x;p.vz=capped.z
 }
 const matched=stagedNoBall?referenceMotion?.[Math.max(0,replayTick-1)]:undefined
 if(matched){p.vx=matched.x;p.vz=matched.z}
 p.x=clamp(p.x+p.vx*step,-15.55,15.55)
 p.z=clamp(p.z+p.vz*step,-7.72,7.72)
 if(Math.abs(p.x)>=15.55)p.vx=0
 if(Math.abs(p.z)>=7.72)p.vz=0
 if(trainingDuel&&duel){
  const before=duel.result
  const touch=duel.tick(p,ball,chest.getWorldPosition(center).z-p.z,shielding)
  if(touch){
   body.applyImpulse({x:body.mass()*(touch.x-ball.vx),y:0,z:body.mass()*(touch.z-ball.vz)},true)
   syncBall();plan=null;collect=recovery=0;cooldown=.14
   if(nearPossession){handover=duel.carrying?'rival':null;zoneControl=0}
   if(duel.carrying&&workshop!=='finish')labAttacking=false
  }
  if(attempt&&duel.carrying){receiveMiss=true;finishReception('Ballon intercepté')}
  if(before!==duel.result&&!receiveMode){$('tip').textContent=duel.result;messageUntil=time+1}
  if(messageUntil&&time>messageUntil){messageUntil=0;$('tip').textContent=duel.carrying?'Récupère le ballon au pied.':'Garde le ballon et passe ton adversaire.'}
 }
 const v=Math.hypot(p.vx,p.vz)
 visualQuietPlant=carryPose&&walkBetween&&!locomotionLab&&!trainingDuel&&!receiveMode&&!defensive&&!aerial&&
  !freeBody&&!shielding&&!playingManual&&!input.fine&&!input.sprint&&!input.brake&&!plan?.strike&&!plan?.receive&&!plan?.defense&&
  handover==='player'&&ball.y<.195&&v<1.6&&rawLength>=.245&&rawLength<=.34
 sprintFrame=!!input.sprint
 latestSpeed=v
 if(v>.12&&!receiving){
  // Body orientation follows velocity; direction of the next touch follows intention.
  p.fx=p.vx/v;p.fz=p.vz/v
 }
 if(recovery){
  const angle=exitSide*.7*smoothstep(recovery,.18,.39)
  p.fx=ux*Math.cos(angle)-uz*Math.sin(angle);p.fz=uz*Math.cos(angle)+ux*Math.sin(angle)
 }
 const baseStick=profile?(profile.active?profile.m:0):magnitude
 const steer=microIntent?Math.max(rawLength,.129):micro?(desiredSpeed>0?Math.max(microMagnitude,.128):0):baseStick
 const ballDirX=gapX/Math.max(.03,gap),ballDirZ=gapZ/Math.max(.03,gap)
 const walkFacing=retainWalk&&coupled<.44&&gap>.22?
  .86*(1-smoothstep(ux*ballDirX+uz*ballDirZ,-.20,.38))*smoothstep(gap,.24,.42):0
 let facingX=anchor?ballDirX:T.MathUtils.lerp(ux,ballDirX,walkFacing)
 let facingZ=anchor?ballDirZ:T.MathUtils.lerp(uz,ballDirZ,walkFacing)
 // Prepare the next strong-foot touch with the body instead of making
 // the boot reach across the standing leg. The thumb still sets the exit.
 const walkPreference=footIdentity&&retainWalk&&!keep&&!input.sprint&&rawLength<.51&&ballSpeed<1.6?
  .49*(1-smoothstep(rawLength,.27,.51))*(1-smoothstep(desiredSpeed,1.15,1.78)):0
 if(dominantPocket&&(keep||walkPreference>.03)&&!freeBody&&gap>.19&&gap<.62&&desiredSpeed>.024){
  const cue=Math.atan2(facingX,facingZ)
  const previousFoot=events.at(-1)
  const resumeStrong=footIdentity&&previousFoot?.side===-preferred&&!previousFoot.action?
   1-smoothstep(time-previousFoot.time,.14,.56):0
  const beside=Math.atan2(ballDirX,ballDirZ)-preferred*Math.atan2(footIdentity?.212+.065*resumeStrong:.132,gap)
  const delta=Math.atan2(Math.sin(beside-cue),Math.cos(beside-cue))
  const offset=clamp(delta,-1.52,1.52)*Math.max(coupled,walkPreference)*(.49+.50*footBias)
  facingX=Math.sin(cue+offset);facingZ=Math.cos(cue+offset)
 }
 const stickX=profile?facingX*steer:input.x
 const stickZ=profile?facingZ*steer:input.z
 const shortStep=useCloseStep&&!legacyBody?closeStep.sample(step,p.x,p.z,heading.yaw,stickX,stickZ,v,
  freeBody?.42:Math.hypot(ball.x-p.x,ball.z-p.z),verticalMode&&freeBody||receiving||!!plan?.receive||!!input.sprint||!!input.shield||!!input.brake||recovery>.17,profile?.gait):undefined
 if(defending&&defending.action!=='none'){
  const yaw=Math.atan2(defending.facingX,defending.facingZ)
  const delta=Math.atan2(Math.sin(yaw-heading.yaw),Math.cos(yaw-heading.yaw))
  heading.reset(heading.yaw+clamp(delta,-.14,.14));p.fx=Math.sin(heading.yaw);p.fz=Math.cos(heading.yaw)
  actor.root.rotation.set(0,heading.yaw,0,'YXZ')
 }else if(!legacyBody){
  if(receiving||plan?.receive){heading.reset(actor.root.rotation.y)}
  else{
   // Keep the dribble simulation and the selected contact surface. Feed a
   // continuous chest direction to the existing rig instead of a velocity snap.
   // With low stick and F1, let the planted foot release before the pelvis
   // gets too far around it. The move vector is still the thumb's.
   const turnDelta=steer>.12?Math.abs(Math.atan2(Math.sin(Math.atan2(stickX,stickZ)-heading.yaw),Math.cos(Math.atan2(stickX,stickZ)-heading.yaw))):0
   const turnTempo=turnAppuis&&micro?1-.32*micro.mix*smoothstep(turnDelta,.28,1.42):1
   const oldYaw=heading.yaw
   const dir=heading.step(step*turnTempo*(shortStep?closeStep.bodyTempo():1)*(delicate?Math.sqrt(tuning.pelvis):1),input.brake?0:stickX,input.brake?0:stickZ,p.vx,p.vz,!!collect||replant)
   const tinyTurn=pivotOnSteps&&plantGuard&&nearPossession&&handover==='player'&&!freeBody&&!defensive&&!aerial&&
    !input.sprint&&!input.brake&&!plan?.strike&&v<.87&&gap<.65&&rawLength<.27
   if(tinyTurn&&microIntent&&(microTurn||turnDelta>.36))closePivotUntil=time+.10
   if(tinyTurn&&time<closePivotUntil){
    // In the inner ring, the root must wait for the next airborne boot.
    // The limit is in degrees per fixed step, not a filter on the stick.
    const delta=Math.atan2(Math.sin(heading.yaw-oldYaw),Math.cos(heading.yaw-oldYaw))
    let open=oldYaw+clamp(delta,-3.85*step,3.85*step)
    const local=arcAppuis.pose
    if(local.weight>.31){
     const stance=local.feet[local.swing===1?1:0]
     if(stance.planted)open=footLimitedHeading(oldYaw,open,stance.yaw,local.weight*.82)
    }
    heading.yaw=stanceHeading(oldYaw,open,actor.feet[0],actor.feet[1],.78)
    p.fx=Math.sin(heading.yaw);p.fz=Math.cos(heading.yaw)
   }else if(plantGuard&&turnAppuis&&freeBody&&micro&&vertical.pose.weight>.16){
    heading.yaw=stanceHeading(oldYaw,heading.yaw,actor.feet[0],actor.feet[1],vertical.pose.weight)
    if(pivotFeet&&vertical.pose.weight>.36){
     const support=vertical.pose.feet[vertical.pose.swing===1?1:0]
     heading.yaw=footLimitedHeading(oldYaw,heading.yaw,support.yaw,vertical.pose.weight)
    }
    p.fx=Math.sin(heading.yaw);p.fz=Math.cos(heading.yaw)
   }else {p.fx=dir.x;p.fz=dir.z}
  }
  actor.root.rotation.set(0,heading.yaw,0,'YXZ')
 }
 const rootYaw=actor.root.rotation.y
 const dx=ball.x-p.x,dz=ball.z-p.z
 const forward=dx*Math.sin(rootYaw)+dz*Math.cos(rootYaw)
 const lateral=dx*Math.cos(rootYaw)-dz*Math.sin(rootYaw)
 const dominantWalk=footIdentity&&retainWalk&&!freeBody&&!defensive&&!aerial&&!rival?.carrying&&
  rawLength>secureDead&&rawLength<.58&&desiredSpeed>.024&&desiredSpeed<1.78&&time>=fullTurnUntil
 const stopping=profile?!profile.active&&!microTurn&&!keep:desiredSpeed<.10&&!microTurn&&!keep
 const neutralFootwork=cadenceUpdate&&!receiveMode&&!shielding&&!input.brake&&!!profile?.fineRequested&&(verticalMode?!!micro&&micro.mix>.65:!profile.active)
 const stopAutoSole=cadenceUpdate&&!receiveMode
 if(stopAutoSole&&plan&&!plan.receive&&!plan.strike&&!plan.defense&&!plan.hit&&stopping)plan=null
 const dist=Math.hypot(dx,dz)
 const speedBall=Math.hypot(ball.vx,ball.vz)
 // A reachable inward turn is not the same as reversing away from the ball.
 const insideLane=wideBootCarry&&turnOutsideBoot&&tightAssist>0&&dist<.43&&
  alongPath>-.34&&Math.abs(cross)>.57&&Math.abs(lateral)>.064&&cross*lateral<0

 const decel=(1-.40*coupled)*(recovery?2.65:clamp(speedBall*1.6,2.1,4.7))*(adaptive?tuning.rolling:1)
 if(rival?.carrying&&(rival.lock>0||dist>.37)){plan=null;collect=0}
 const approaching=-(dx*ball.vx+dz*ball.vz)/Math.max(.04,dist)
 function receptionFoot(a:ReceiveAttempt):{gesture:ReceiveGesture;side:Side;surface:Surface}{
  const gesture=receiveGesture(a.stick,{x:p.fx,z:p.fz})
  const side:Side=Math.abs(lateral)>.035?(lateral>0?1:-1):preferred
  if(gesture==='pull'&&ball.y<.19)return {gesture,side,surface:'sole'}
  if(gesture!=='side')return {gesture,side,surface:gesture==='cushion'&&select('feed-surface').value==='outside'?'outside':'inside'}
  const exitSide:Side=a.stick.x*Math.cos(rootYaw)-a.stick.z*Math.sin(rootYaw)>0?1:-1
  const setting=select('feed-surface').value
  const useOutside=setting==='outside'||setting==='auto'&&Math.abs(lateral)>.09&&side===exitSide
  const chosen:Side=Math.abs(lateral)>.18?side:useOutside?exitSide:exitSide===1?-1:1
  return {gesture,side:chosen,surface:useOutside?'outside':'inside'}
 }
 if(receiving&&attempt&&!plan&&ball.y<.31&&
   (attempt.late&&dist<.43 || attempt.arrived===undefined&&dist<.73&&approaching>.1&&
     (dist-.34)/Math.max(.4,approaching)<.123)){
  const {gesture,side,surface}=receptionFoot(attempt)
  const yaw=bootSurface(side,surface).yaw
  plan={receive:gesture,cut:0,pivot:false,side,surface,age:attempt.late?.035:0,hold:0,hit:false,yaw,point:new T.Vector3(),dirX:ux,dirZ:uz}
 }
 if(finish&&!freeBody&&(input.pass||input.shoot||input.cross)){
  const style=(input.cross?'cross':input.shoot?select('shot-style').value:select('pass-style').value) as StrikeStyle
  if(!rival?.carrying&&dist<.64&&forward>-.19&&ball.y<.245){
   const mx=input.aimX??0,mz=input.aimZ??0,len=Math.hypot(mx,mz)
   const take=len>.12?{x:mx/len,z:mz/len}:magnitude>.19?{x:ux,z:uz}:{x:p.fx,z:p.fz}
   const surf=shotProfile(style).surface,side=preferred
   plan={strike:style,side,surface:surf,cut:0,pivot:false,age:0,hold:0,hit:false,yaw:bootSurface(side,surf).yaw,
    point:new T.Vector3(),dirX:take.x,dirZ:take.z};cooldown=0;collect=recovery=0
  }else {$('touch').textContent='Ballon hors de portée'}
 }
 if(defending?.contact&&!plan&&!freeBody&&dist<.62){
  const side:Side=Math.abs(lateral)>.035?(lateral>0?1:-1):preferred
  const surf:Surface=defending.contact.kind==='intercept'?'inside':'laces'
  const d=Math.hypot(defending.contact.vx,defending.contact.vz)||1
  plan={defense:defending.contact,side,surface:surf,cut:0,pivot:false,age:.050,hold:0,hit:false,
   yaw:bootSurface(side,surf).yaw,point:new T.Vector3(),dirX:defending.contact.vx/d,dirZ:defending.contact.vz/d}
 }
 if(delicate&&profile?.entry&&plan?.hit&&!plan.adaptive&&!plan.receive&&plan.hold>.032){plan=null;cooldown=0}
 const priorCarry=events.at(-1)
 const lastThumbDot=priorCarry?.requestX===undefined?1:priorCarry.requestX*ux+(priorCarry.requestZ??0)*uz
 const lateralRetarget=time>=fullTurnUntil&&ux*p.fx+uz*p.fz>-.38&&lastThumbDot>-.48
 const newSideIntent=time<sideIntentUntil&&lateralRetarget&&lastThumbDot<.80
 const cutRequest=firstAppui&&newSideIntent&&coupled>.55&&dist>.17&&dist<.43&&forward>-.19&&
  !!priorCarry?.exitDir&&!priorCarry.action&&priorCarry.exitDir.x*ux+priorCarry.exitDir.z*uz<.62&&
  time-settledAt>=.100&&speedBall<.9&&!collect&&!noGather&&!stopping
 if(cutRequest&&(!plan||plan.hit&&plan.possession&&!plan.landing&&!plan.pivot&&plan.hold>=.043)){
  plan=null;cooldown=0
 }
 const foundationCarry=foundation&&!trainingDuel&&!receiveMode&&workshop==='adaptive'&&!playingManual&&!shielding&&!freeBody&&!input.sprint&&!input.brake&&nearPossession&&handover==='player'&&ball.y<.180&&rawLength>secureDead&&rawLength<=.56&&v<1.6&&!stopping
 const slowCarrierIntent=contactV2&&slowContact&&!foundationCarry&&handover==='player'&&
  !freeBody&&!receiving&&!receiveMode&&!defensive&&!aerial&&!shielding&&!stopping&&!input.sprint&&!input.brake&&
  v<2.10&&(desiredSpeed<2.65||v<1.35)&&rawLength>secureDead&&ball.y<.182&&dist<.62
 if(slowCarrierIntent&&plan&&!plan.hit&&!plan.strike&&!plan.defense&&!plan.receive&&plan.side!==preferred){
  // A cut may bring a formerly running carrier back to walking mid-plan.
  // Never finish the old weak-foot swing as if it were the new intention.
  plan=null
 }
 const slowCorridor=corridorOn&&slowCarrierIntent&&retainWalk&&!trainingDuel&&!input.fine&&!input.techFeint&&
   !input.shoot&&!input.pass&&!input.cross&&!plan?.strike&&!plan?.defense&&!plan?.receive&&!collect&&!resume&&
   rawLength>=.205&&rawLength<=.385&&dist>.145&&dist<.62&&ball.y<.166&&v<1.6
 const plainWalk=walkFirst&&walkBetween&&slowCarrierIntent&&retainWalk&&
  !trainingDuel&&!input.shoot&&!input.pass&&!input.cross&&!input.techFeint&&!input.fine&&!microTurn&&
  !sideChange&&!cutPending&&!newSideIntent&&!collect&&!resume&&rawLength>=.245&&rawLength<=.34&&v<1.6
 const continuousCarry=continuous&&foundationCarry&&(!plan||!!plan.ticket)&&!input.techFeint
 if(!playingManual&&!defensive&&!aerial&&gripWanted<.69&&!freeBody&&!receiving&&(!rival?.carrying||(!rival.lock&&dist<=.37))&&!plan&&recovery<.17&&cooldown===0&&ball.y<.24){
  const along=dx*ux+dz*uz,closing=(p.vx-ball.vx)*ux+(p.vz-ball.vz)*uz
  const reach=sideChange&&magnitude<.59?.635:sideChange?.55-.032*sharp:(speedBall<.2?.47:.34)+.031*v+(recent&&dot<.8?.115:0)
  const acceptable=stopAutoSole&&stopping?false:collect?dist<(entrySpeed>1.8?.435:.55):stopping?(input.brake||shielding||neutral>.13)&&dist<.56&&(speedBall>.15||shielding&&shieldTime<.2||(!!input.brake&&events.at(-1)?.surface!=='sole')):dist<reach && forward>-.13 &&
   (sideChange||along>-.1||dist<.39) && (sideChange||dist<.35||closing>.15||speedBall<.5)
  const shortReach=clamp(.481+.068*v+.06*tuning.distance-.044*finesse,.39,.64)
  const shortTouch=dist<shortReach&&forward>-.26&&dist>.17&&
   (profile?.entry&&dot>.32&&speedBall<3.3||speedBall<.45||closing>.06||v<.48&&speedBall<.83||Math.abs(cross)>.35||dot<-.45&&dist<.43)
  // Returning from F1 asks for the first reachable boot, never a fake
  // touch: an unreachably far ball falls through to ordinary free pursuit.
  const resumeTouch=resume&&dist<clamp(.47+.035*v,.47,.59)&&dist>.17&&forward>-.19&&
    (dot>-.45||dist<.43)&&((p.vx-ball.vx)*dx+(p.vz-ball.vz)*dz>-.48||dist<.39)
  // Prepare a short touch only while the player is moving toward a reachable
  // ball or turning across it. Never try to retrieve a ball the thumb left behind.
  const radial=along/Math.max(.05,dist)
  const tightReach=.43+.075*clamp(v,0,1.3)+.030*(1-tightAssist)
  const tightTouch=tightAssist>0&&!stopping&&!collect&&dist>.17&&dist<tightReach&&
   forward>-.18&&(radial>-.19||insideLane)&&speedBall<Math.max(1.05,v+.73)&&
   (dist<.34||radial>.35||sideChange||insideLane||closing>.06)
   const nearStrong=coupled>.45&&lateral*preferred>-(.052+.041*footBias)&&forward>.075&&
   (ux*p.fx+uz*p.fz>.31||lateral*preferred>.045&&dot>-.60)
  // Within the inner stick ring, give the strong foot first refusal. A
  // fallback is still warranted for a ball already beyond its safe reach.
  const strongLane=lateral*preferred
  const exitOnStrong=preferred*(ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw))
  const strongInPocket=dominantPocket&&keep&&rawLength<=secureStick+(footIdentity?.019:.012)&&
   strongLane>(exitOnStrong>.26?(footIdentity?.018:.040):-.125)&&forward>-.090&&dist<.49&&
   !(capability.weakFoot>.92&&strongLane<-.066&&loadedSide===preferred)
  const naturalStrong=!keep&&dominantWalk&&canCarryWithDominant(strongLane,forward,dist,exitOnStrong,
   alongPath<-.13||newSideIntent&&lastThumbDot<.28,loadedSide===preferred,capability.weakFoot)
  const arcSide:Side=strongInPocket||naturalStrong||nearStrong?preferred:Math.abs(lateral)>.053?(lateral>0?1:-1):preferred
  const arcSurface=(sideZones?directedBootSurface(arcSide,ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw)):undefined)??(arcSign===arcSide?'outside':'inside')
  const arcWidth=lateral*arcSide
  const landingSpace=arcSurface==='inside'?arcWidth<.29:arcWidth>.087
  const arcTouch=microTurn&&landingSpace&&time>=arcUntil&&dist>.17&&dist<.485&&forward>-.15&&
   speedBall<.91&&radial>-.56&&(dist<.37||radial>-.23)
  const waitingFirst=time-settledAt>.31||!events.length
  const contactIntent=events.at(-1)?.exitDir
  const freshCut=coupled>.45&&!!contactIntent&&contactIntent.x*ux+contactIntent.z*uz<.64
  const keepTurn=keep&&microTurn&&landingSpace&&time>=arcUntil
  const keepTouch=keep&&(!microTurn||keepTurn||waitingFirst&&events.length===0)&&
   dist>.162&&dist<(handover==='player'?.52:.47)&&forward>-.19&&lateral*arcSide<.355&&
   speedBall<(waitingFirst?1.32:1.04)&&(radial>-.19||dist<.43&&radial>-.84||coupled>.55&&dist<.35&&forward>.13)
  const closeArc=keepTouch&&keepTurn
  const opening=(ball.vx-p.vx)*dx/Math.max(.05,dist)+(ball.vz-p.vz)*dz/Math.max(.05,dist)
  const settle=walkWeight>.1&&!microTurn&&!sideChange&&!collect
  // During a walk, wait for the landing and the next reachable touch.
  // Don't wind up again while the previous tap is still opening the gap.
  const walkReady=cutPending||!settle||!events.length||time-settledAt>=.235&&
   (opening<=.055||dist<.34&&speedBall<.20||dist<.245)
  const walkTouch=settle&&walkReady&&radial>-.19&&dist>.17&&dist<.49+.029*v&&forward>-.15&&
   (v>.09||microIntent)&&speedBall<v+.68
  const walkingRecovery=retainWalk&&!collect&&!stopping&&dist>.17&&dist<.53&&forward>-.19&&speedBall<1.38&&
   (opening<.14||dist<.34)&&time-settledAt>=.20
  const guideTouch=cutRequest||coupled>.45&&freshCut&&(!microTurn||Math.abs(arcRate)>3.4)&&time-settledAt>=.166&&dist>.17&&dist<.47&&
   (forward>-.23||dist<.34&&Math.abs(lateral)>.12)&&lateral*arcSide<.32&&speedBall<.9
  const strongOwner=slowCarrierIntent
  const strongWalkContact=slowContact&&slowSpinTicks<4&&!foundationCarry&&handover==='player'&&!shielding&&!collect&&!resume&&!stopping&&
   !input.sprint&&!input.brake&&rawLength>secureDead&&rawLength<=.36&&v<1.10&&
   ball.y<.166&&dist<.51&&forward>-.13
  const previousExit=priorCarry?.exitDir
  const continuing=!!previousExit&&previousExit.x*ux+previousExit.z*uz>.88&&!newSideIntent
  // Let a forward touch roll before asking the other leg to take another.
  // Never wait on a new direction, an interception, or a genuine recovery.
  const rollSettling=cleanRoll&&(!foundationCarry||Math.abs(arcRate)<.32)&&rawLength<.247&&!input.sprint&&keep&&continuing&&Math.abs(arcRate)<.58&&!resume&&!collect&&!stopping&&
   time-settledAt<.33&&dist>.19&&dist<.51&&forward>0
  // Don't ask for another tap on the same line while a clean ground
  // touch is still rolling inside reach. Do not delay a requested cut.
  const strideQuiet=stridePocket&&masteryHere&&continuing&&!resume&&!collect&&!stopping&&!guideTouch&&
   Math.abs(arcRate)<.38&&dot>.82&&forward>.13&&forward<.46&&dist<.50&&
   speedBall>.31&&opening>-.08&&time-settledAt<.235
  const nearCut=cutPending&&!collect&&!stopping&&dist>.17&&dist<.43&&forward>-.19&&lateral*preferred<.32&&speedBall<1.12
  // A leg should not wind up merely because it can reach the ball again.
  // Read the thumb and the physical roll, not a timer that blocks a cut.
  const rollFreely=quietRoll&&slowContact&&!foundationCarry&&priorCarry?.exitDir&&!priorCarry.pivot&&!priorCarry.action&&
   !cutPending&&!newSideIntent&&!microTurn&&!sideChange&&!stopping&&!collect&&!resumeTouch&&!shielding&&
   !trainingDuel&&!receiveMode&&!input.sprint&&!input.brake&&
   ball.y<.168&&v<1.88&&desiredSpeed<2.10&&handover==='player'&&
   lastThumbDot>.97&&priorCarry.exitDir.x*ux+priorCarry.exitDir.z*uz>.94&&
   (walkBetween&&rawLength<.395?canWalkBetweenTouches:canLetBallRoll)(dist,along,dx*uz-dz*ux,speedBall,(ball.vx*ux+ball.vz*uz)/Math.max(.001,speedBall),
    (ball.vx-p.vx)*ux+(ball.vz-p.vz)*uz,
    (ball.vx-p.vx)*uz-(ball.vz-p.vz)*ux,time-priorCarry.time,decel,rawLength)
  const normalStep=walkFirst&&plainWalk&&!!priorCarry?.exitDir&&!priorCarry.pivot&&!priorCarry.action&&lastThumbDot>.97&&
   walkCanContinue(dist,along,dx*uz-dz*ux,p.vx*ux+p.vz*uz,p.vx*uz-p.vz*ux,
    ball.vx*ux+ball.vz*uz,ball.vx*uz-ball.vz*ux,speedBall,decel,time-priorCarry.time,Math.min(.35,.30+Math.max(0,rawLength-.27)))
  if(nearCut||!normalStep&&!rollFreely&&!rollSettling&&!strideQuiet&&(resumeTouch||guideTouch||walkingRecovery||walkReady&&(walkTouch||(keep?keepTouch:microTurn?arcTouch:tightAssist>0?tightTouch:(delicate&&!collect?shortTouch:acceptable))))){
   const cut=ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw)
   // Reach across the body only if the ball is close to the preferred boot.
   const weak=lateral*preferred<-.125 || (!sideChange&&Math.abs(lateral)<.12 && cut*preferred<-.68)
   const legacyFoot:Side=transfer||(weak?(preferred===1?-1:1):preferred)
   const turn=ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw)
   const useAdaptive=(walkingRecovery||walkTouch||delicate||resumeTouch||tightTouch||arcTouch||keepTouch)&&!collect&&!stopping
   const previousTouch=events.at(-1)
   const boot=useAdaptive?chooseBoot({lateral,forward,exit:turn,back:ux*Math.sin(rootYaw)+uz*Math.cos(rootYaw),preferred,
    support:loadedSide,last:previousTouch?.side??0,lastAge:time-(previousTouch?.time??-10),speed:v,gap:dist,fine:finesse,precision:capability.precision,weakFoot:capability.weakFoot,strongBias:tightTouch?tightAssist:0}):undefined
   const straightCarry=wideBootCarry&&!closeArc&&!arcTouch&&(keepTouch||tightTouch)&&Math.abs(turn)<.30&&Math.abs(intent)<.37&&alongPath>.80
   const strideCarry=wideBootCarry&&turnOutsideBoot&&!tightAssist&&(!delicate||walkTouch)&&!input.sprint&&!shielding&&
    !collect&&!stopping&&!resumeTouch&&v>.72&&forward>.16&&Math.abs(turn)<.27&&Math.abs(intent)<.34&&alongPath>.88
   const sprintBoot=newMicroCarry&&!!input.sprint&&!shielding&&!collect&&!resumeTouch&&!stopping&&
    forward>.12&&Math.abs(turn)<.34&&alongPath>.85&&v>1.18
   const sprintSide:Side=Math.abs(lateral)>.070?(lateral>0?1:-1):preferred
   // Open onto the same side as the reachable boot. Never cross the legs
   // to use the preferred foot when the ball is already on the other side.
   const laneSide:Side=Math.abs(lateral)>.070?(lateral>0?1:-1):preferred
   const initialSide=strongWalkContact||strongOwner?preferred:(strongInPocket||naturalStrong)&&!resumeTouch&&!collect&&!stopping?preferred:keepTouch||arcTouch||guideTouch||walkingRecovery?arcSide:sprintBoot?sprintSide:straightCarry||strideCarry||tightTouch&&insideLane?laneSide:boot?.side??legacyFoot
   const laneFar=slowCorridor&&lateral*initialSide<-.095&&forward>.015
   const side:Side=laneFar?(initialSide===1?-1:1):initialSide
   const hook=collect&&!transfer&&entrySpeed>1.8&&turn*side>-.38
   const chosen=tightTouch&&boot?.surface==='sole'?'inside':boot?.surface==='sole'&&stopAutoSole&&(resumeTouch||!requestedSole(!!profile?.fineRequested,profile?.m??0,ux*Math.sin(rootYaw)+uz*Math.cos(rootYaw)))?'inside':boot?.surface
   const closeSurface:Surface=closeArc?arcSurface:insideLane?'inside':
    coupled>.35?(cut*side<-.23||lateral*side<.062?'inside':'outside'):lateral*side>.084?'outside':'laces'
   // For clear side input, use the corresponding edge of the selected boot.
   // Keep the arc's surface for ambiguous near-straight thumb directions.
   const directedSide=cut*side
   const directedSurface=firstAppui&&newSideIntent&&coupled>.55&&!resumeTouch&&(keepTouch||guideTouch)&&Math.abs(directedSide)>.34?
    (directedSide>0?'outside':'inside'):undefined
   const oldSurface:Surface=(sideZones&&!stopping&&!collect&&!input.sprint?directedBootSurface(side,turn):undefined)??directedSurface??(naturalStrong&&side===preferred&&strongLane>.105&&exitOnStrong>-.12?'outside':undefined)??((guideTouch||walkingRecovery)&&!keepTouch?(cut*side>.13?'outside':'inside'):keepTouch?closeSurface:arcTouch?arcSurface:straightCarry||strideCarry||sprintBoot?(lateral*side>=.073?'outside':'laces'):wideBootCarry&&turnOutsideBoot&&(tightTouch&&insideLane||shielding&&!stopping&&!collect)?'inside':chosen??(stopping?'sole':hook?'outside':transfer||collect?'inside':Math.abs(turn)>.30?(turn*side>0?'outside':'inside'):'laces'))
   // Read the start of the cut before the hips can rotate underneath it.
   // Below that threshold, take the edge that is already facing the ball.
   const surface:Surface=laneFar?(directedBootSurface(side,turn,.28)??'inside'):strongWalkContact?
    (directedBootSurface(side,slowTurnSignal||turn,.25)??(lateral*side>.163?'outside':'inside')):
    oldSurface
   const ticket=foundationCarry&&!collect&&!resumeTouch&&surface!=='sole'&&(rawLength<=.247||Math.abs(lateral)<=.185)?touchPlanner.next({side,surface,preferred,support:supportPlanner.loaded,forward,lateral,stickAcross:turn,gap:dist,speed:v,arcRate,first:!events.length,cut:microTurn||newSideIntent||Math.abs(cut)>.42}):undefined
   const spec=bootSurface(ticket?.side??side,ticket?.surface??surface)
   if(arcTouch||closeArc)arcUntil=time+.32
   plan={slowContact:strongWalkContact,dominantCarry:strongOwner,walk:walkTouch||walkingRecovery,secureWalk:walkingRecovery,possession:keepTouch||guideTouch||nearCut,microTurn:arcTouch||closeArc,carryLane:straightCarry||strideCarry||sprintBoot?side:undefined,tight:keepTouch?Math.max(.7,zone):arcTouch?Math.max(.78,carryAssist):tightTouch?tightAssist:undefined,resume:resumeTouch,adaptive:useAdaptive||(strongInPocket||naturalStrong)&&!collect&&!stopping,cut:collect||stopping?0:intent,pivot:!!collect,ticket,side:ticket?.side??side,surface:ticket?.surface??surface,age:0,hold:0,hit:false,yaw:hook?side*.47:collect?side*.12:spec.yaw,point:new T.Vector3(),dirX:ux,dirZ:uz}
   if(ticket&&ticket.surface==='inside'&&!events.length&&lateral*ticket.side<.06){plan.yaw=ticket.side*.56}

  }
 }
 let ct:ContactTarget|undefined
 if(plan?.ticket&&!plan.hit&&!foundationCarry)plan=null
 if(plan){
  plan.age+=step
  if(plan.hit){
   plan.hold+=step
   const sole=plan.surface==='sole'
   if(plan.receive){
    // Follow the exit only after true contact. Keep the amortising foot close;
    // a sole drag follows back instead of pushing toward the incoming pass.
    const follow=(plan.receive==='pull'?1.85:plan.receive==='side'?1.60:.17)*
     (1-smoothstep(plan.hold,.043,.12))
    plan.point.x+=plan.dirX*follow*step;plan.point.z+=plan.dirZ*follow*step
   }else if(sole&&recovery>.28){plan.point.set(ball.x,ball.y,ball.z)}else if(sole&&stopping&&!stopAutoSole&&dist<.48&&speedBall<.12&&plan.hold<.65){
    plan.point.set(ball.x,ball.y,ball.z)
   }else if(!sole){
    // Visible follow-through in the direction of the strike; fixed world contact then release.
    const returnStride=plainWalk&&plan.slowContact&&!plan.microTurn
    const follow=(plan.adaptive?Math.min(.73,v+.12):plan.pivot?1.9:v+.32)*(returnStride?.45:1)
    plan.point.x+=plan.dirX*follow*step;plan.point.z+=plan.dirZ*follow*step
   }
   const release=plan.microTurn&&plan.landing?.095:plan.microTurn?.026:plan.possession?.020:plan.tight?.016:plan.strike?.072:plan.defense?.023:plan.adaptive?.012:plan.receive?plan.receive==='pull'?.09:plan.receive==='cushion'?.045:.064:sole&&stopping&&!stopAutoSole?.55:sole&&recovery?.075:plan.cut?.045:.025
   const settleToGait=plainWalk&&plan.slowContact&&!plan.microTurn&&plan.surface!=='sole'
   const weight=1-smoothstep(plan.hold,settleToGait?0:release,settleToGait?.085:release+(plan.microTurn&&plan.landing?.069:plan.microTurn?.106:plan.adaptive?.075:.115))
   if(weight<=0){cooldown=plan.possession&&!plan.microTurn?.047:plan.tight?.021:plan.adaptive?.055/Math.max(.4,profile?.gait.cadence??1):.035;plan=null}
   else ct={strongWalk:plan.slowContact||plan.dominantCarry,receive:plan.receive,microTurn:plan.microTurn,pocket:!!plan.possession&&coupled>.35,
    landing:plan.landing?{...plan.landing,blend:smoothstep(plan.hold,.017,.106)}:undefined,
    outsideTouch:turnOutsideBoot&&(plan.slowContact||plan.carryLane||plan.microTurn||plan.possession&&coupled>.35)&&plan.surface==='outside'?1-smoothstep(plan.hold,.031,.088):undefined,sweep:plan.receive?0:plan.hit?-smoothstep(plan.hold,0,.115):1-smoothstep(plan.age,0,.083),cut:plan.cut,pivot:plan.pivot||plan.receive==='cushion'||plan.receive==='shield',side:plan.side,surface:plan.surface,weight,x:plan.point.x,y:plan.point.y,z:plan.point.z,yaw:plan.yaw}
  }else{
   // A thumb crossing the radius of the micro ring must not pull the
   // already swinging foot away from a reachable ball.
   const commitStep=plan.possession&&handover==='player'&&retainWalk&&plan.age>=.052&&plan.age<=.20&&
    dist<.50&&forward>-.16&&plan.dirX*ux+plan.dirZ*uz>.34
   if(!plan.receive&&!plan.strike&&!plan.defense&&(stopping&&plan.surface!=='sole' || !plan.adaptive&&!collect&&!stopping&&plan.surface==='sole'||plan.possession&&(!keep&&!commitStep&&!plan.slowContact||dist>.59)||plan.microTurn&&!plan.possession&&(!microTurn||dist>.53)||plan.tight&&!plan.possession&&!plan.microTurn&&(!tightAssist||dist>.55||!insideLane&&(dx*ux+dz*uz)/Math.max(.05,dist)<-.28)||plan.adaptive&&!plan.walk&&!plan.tight&&!plan.resume&&!delicate)){plan=null}
   else {
    if(!plan.receive&&!plan.strike&&!plan.defense&&!stopping&&!collect&&!plan.ticket&&!plan.slowContact){
     if(!plan.possession&&!plan.microTurn&&plan.dirX*ux+plan.dirZ*uz<-.35){
      if(plan.adaptive){plan.age=Math.min(plan.age,.036);plan.cut=cross}
      else {plan.age=step;plan.cut=cross}
     }
     if(!plan.possession&&plan.carryLane&&plan.dirX*ux+plan.dirZ*uz<.87){
      plan.carryLane=undefined
      // Keep the reachable leg but expose the surface for the new direction.
      const across=ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw)
      plan.surface=across*plan.side>0?'outside':'inside'
      plan.yaw=bootSurface(plan.side,plan.surface).yaw
     }
     if(sideZones&&!input.sprint&&plan.age<.071&&plan.surface!=='sole'){
      const chosen=directedBootSurface(plan.side,ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw),.32)
      if(chosen&&chosen!==plan.surface){plan.surface=chosen;plan.yaw=bootSurface(plan.side,chosen).yaw;plan.carryLane=undefined}
     }
     if(firstAppui&&newSideIntent&&plan.possession&&coupled>.55&&plan.dirX*ux+plan.dirZ*uz<.80){
      const crossThumb=(ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw))*plan.side
      if(Math.abs(crossThumb)>.34){
       const redirected=crossThumb>0?'outside':'inside'
       if(redirected!==plan.surface){
        plan.surface=redirected;plan.yaw=bootSurface(plan.side,redirected).yaw
        plan.age=Math.min(plan.age,.052);plan.carryLane=undefined
       }
      }
     }
     plan.dirX=ux;plan.dirZ=uz
     const turn=ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw)
     if(!plan.adaptive&&!plan.carryLane&&plan.age<.075){
      if(intent)plan.cut=intent
      if(transfer&&!plan.dominantCarry)plan.side=transfer
      plan.surface=transfer||wideBootCarry&&turnOutsideBoot&&shielding?'inside':Math.abs(turn)>.27?(turn*plan.side>0?'outside':'inside'):'laces'
      plan.yaw=bootSurface(plan.side,plan.surface).yaw
     }
    }
    if(plan.slowContact&&plan.age<=step*2&&slowTurnSignal){
     const surface=directedBootSurface(plan.side,slowTurnSignal)
     if(surface&&surface!==plan.surface){
      plan.surface=surface;plan.yaw=bootSurface(plan.side,surface).yaw;plan.carryLane=undefined
     }
     plan.dirX=ux;plan.dirZ=uz
    }
    if(cutPending&&!plan.ticket&&!plan.pivot&&!plan.resume&&!plan.receive&&!plan.strike&&!plan.defense&&plan.side===preferred){
     const surface=directedBootSurface(plan.side,cutSide)
     // Do not repeatedly reset an already lifting leg. Keep its presentation
     // after preparation, but update the direction at which the ball exits.
     if(surface&&plan.age<=.045){plan.surface=surface;plan.yaw=bootSurface(plan.side,surface).yaw}
     plan.dirX=ux;plan.dirZ=uz;plan.carryLane=undefined
    }
    if(plan.ticket&&!plan.ticket.locked){
     const wanted=directedBootSurface(plan.side,ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw),.32)
     if(wanted&&wanted!==plan.surface){plan.surface=plan.ticket.surface=wanted;plan.yaw=bootSurface(plan.side,wanted).yaw}
     plan.dirX=ux;plan.dirZ=uz
     plan.ticket.curved||=Math.abs(arcRate)>.40||newSideIntent
     if(plan.age>=.048)plan.ticket.locked=true
    }
    const prep=smoothstep(plan.age,0,plan.slowContact?.073:plan.ticket?plan.ticket.prep:plan.microTurn?.091:plan.walk?.081:plan.possession?.068:plan.strike?.110:plan.defense?.082:plan.tight?.052:plan.adaptive?.064:plan.cut?.098:.083)
    // Only predict during preparation; at impact aim at the actual ball.
    const lead=(1-prep)*.035
    if(plan.receive&&attempt&&(plan.age<.09||dist>.305&&time-attempt.intentAt<.037)){
     const {gesture,side,surface}=receptionFoot(attempt)
     plan.receive=gesture;plan.side=side;plan.surface=surface;plan.dirX=ux;plan.dirZ=uz
     plan.yaw=bootSurface(side,surface).yaw
    }
    const closing=-(dx*ball.vx+dz*ball.vz)/Math.max(.05,dist)
    const advance=plan.receive?clamp((dist-.34)/Math.max(.5,closing),0,.095):plan.ticket?plan.ticket.lead*(1-prep):lead
    const px=ball.x+ball.vx*advance, pz=ball.z+ball.vz*advance
    if(plan.ticket)predictedContact.set(px,ball.y,pz)
    const reach=plan.receive?Math.min(1,.37/Math.max(.01,Math.hypot(px-p.x,pz-p.z))):1
    const weight=plan.receive?smoothstep(plan.age,0,.056)*(1-.35*smoothstep(dist,.38,.64)):prep*(1-smoothstep(plan.age,.21,.30))
    ct={strongWalk:plan.slowContact||plan.dominantCarry,receive:plan.receive,microTurn:plan.microTurn,pocket:!!plan.possession&&coupled>.35,
     outsideTouch:turnOutsideBoot&&(plan.slowContact||plan.carryLane||plan.microTurn||plan.possession&&coupled>.35)&&plan.surface==='outside'?smoothstep(plan.age,0,plan.microTurn?.063:.031):undefined,sweep:plan.receive?0:plan.ticket?(1-smoothstep(plan.age,0,.062))*.38:1-smoothstep(plan.age,0,.083),cut:plan.cut,pivot:plan.pivot||plan.receive==='cushion'||plan.receive==='shield',side:plan.side,surface:plan.surface,weight,x:p.x+(px-p.x)*reach,y:ball.y,z:p.z+(pz-p.z)*reach,yaw:plan.yaw}
   }
  }
 }
 if(plan&&!plan.hit&&plan.pivot&&!collect){plan=null;ct=undefined}
 if(plan&&!plan.hit&&plan.age>(plan.receive?.69:.25)){plan=null;failed++}
 const supportShift=plan&&ct?.receive&&ct.receive!=='cushion'?
  clamp((plan.dirX*Math.cos(rootYaw)-plan.dirZ*Math.sin(rootYaw))*.44+ct.side*.14,-.48,.48)*ct.weight:0
 if(!verticalMode&&profile?.active||input.sprint||input.brake||shielding||ct)fineAppuis.cancel()
 const rhythm=fineAppuis.sample(step,neutralFootwork&&!ct,dist,v,finesse,tuning.cadence,p.x,p.z,rootYaw,ball.x,ball.z,ball.vx,ball.vz)
 const freeMicroPose=verticalMode&&!ct?vertical.sample(step,micro?.mix??0,neutralFootwork&&fineAppuis.braced,
  p.x,p.z,p.vx,p.vz,rootYaw,actor.feet,tuning.cadence,tuning.appuiLift,feint?.unlock??0,turnAppuis,heading.rate,plantGuard&&turnAppuis,pivotFeet,steer>.12?Math.atan2(stickX,stickZ):rootYaw,nearPossession&&freeBody?tuning.fineSteps:undefined,.059*Math.max(fineStanding,anchor?.83:0),firstFineSupport||undefined,anchor):undefined
 const closePivot= pivotOnSteps&&time<closePivotUntil&&!freeBody&&!input.sprint&&!plan?.strike&&handover==='player'
 const arcMix=closePivot?Math.max(microTurn?.95:0,.74):microTurn?.95:0
 const quietArc=arcAppuis.sample(step,arcMix,false,p.x,p.z,p.vx,p.vz,rootYaw,actor.feet,closePivot?.88:.78,.014,0,true,
  closePivot?clamp(heading.rate,-3.85,3.85):heading.rate,true,true,Math.atan2(ux,uz))
 const nativeFeet=playingManual&&feint?.manualAge!==undefined&&feint.manualSide?
  feintSteps.pose(studioFeintFrame(feint.manualAge),feint.manualSide===1,feint.manualAge,p.x,p.z,rootYaw,feint.manualSide,ball.x,ball.z):undefined
 const microPose=nativeFeet??freeMicroPose??quietArc
 const phrasing=nearPossession?finePhrasing.sample(step,!!freeMicroPose&&freeBody&&!input.sprint,
  ux*Math.cos(rootYaw)-uz*Math.sin(rootYaw),vertical.pose.beats,vertical.pose.phase,vertical.pose.weight,
  !anchor&&rawLength<(microIntent?secureDead:tuning.appuiDead)+.009,firstFineSupport?firstFineSupport===1?-1:1:undefined):undefined
 if(phrasing&&freeBody&&fineSession.moving&&phrasing.side&&phrasing.group&&
  vertical.pose.phase>.43&&phrasing.weight>.036&&
  phrasing.pulses!==cueBeat&&rawLength>.062){
   const lat=phrasing.side
   cueBeat=phrasing.pulses;cueUntil=time+fineCueWindow(capability.precision,capability.dexterity)
   cueX=fineForward.z*lat*.88+fineForward.x*.47497
   cueZ=-fineForward.x*lat*.88+fineForward.z*.47497
   cueMag=rawLength;cueUX=ux;cueUZ=uz
 }
 actor.root.position.set(p.x,0,p.z)
 astraPhaseBefore=actor.gaitPhase?.()??0
 const request=plan?.strike?(plan.strike.startsWith('pass')||plan.strike==='cross'?'pass':'shoot'):defending&&defending.action!=='none'&&defending.action!=='jockey'?'tackle':shielding?'shield':v>.1?'run':'idle'
 const poseTime=plan?.strike?plan.age:defending?.age??shieldTime
 const driveMs=driveAt<0?0:performance.now()-driveAt
 const locomotionAt=profiler?.start()??-1
 actor.update(step,v,request,0,poseTime,{walkLane:slowCorridor,continuousCarry,player:p,ball,snap,quality:2,contact:ct,stepTarget:ct?undefined:shortStep??(!verticalMode?rhythm:undefined),microPose:microPose,fineAccent:phrasing,fineGuard:fineStanding,preserveFoot:plantGuard&&freeBody,keepFootLane:dominantPocket&&closePivot&&keep,workshopPose:flight?{kind:flight.kind,side:preferred,weight:Math.sin(Math.PI*clamp((time-flight.starts)/.38,0,1))}:defending?.action==='slide'?{kind:'slide',weight:Math.sin(Math.PI*clamp(defending.age/.62,0,1))}:undefined,noCarry:playingManual||verticalMode&&freeBody,braceFoot:neutralFootwork&&fineAppuis.braced,bodyPose:flex?.pose,shoulderFeint:feint,adaptive:profile&&profile.gait.weight>.025?profile.gait:undefined,training:true,intent:receiving||plan?.receive?supportShift:legacyBody?intent:clamp(intent*.36+heading.lean,-1,1),fake,sharp})
 profiler?.end('locomotion',locomotionAt)
 loadedSide=actor.supportSide?.()??0
 if(compareContacts)supportPlanner.sample(loadedSide,actor.feet)
 const matrixAt=profiler?.start()??-1
 snap=false;actor.root.updateMatrixWorld(true)
 profiler?.end('contactMatrices',matrixAt)
 const contactAt=profiler?.start()??-1
 let struck=false
 if(!freeBody&&plan&&!plan.hit&&ct&&ct.weight>(plan.ticket?.id ? .75 : .90)){
  const foot=footJoints[plan.side===1?0:1]
  worldSurface(foot,plan.side,plan.surface,pad,normal)
  offset.set(ball.x,ball.y,ball.z).sub(pad)
  const length=offset.length(),error=Math.abs(length-radius),alignment=offset.dot(normal)/Math.max(.0001,length)
  const ticket=plan.ticket
  const proof=ticket&&alignment>.62&&length<radius+.027?limbs.contactProof(plan.side,ballCollider,actionBallPrevious):undefined
  const deepTarget=continuousCarry&&proof&&proof.proof==='overlap'&&proof.range<-.012
  const rooted=ticket&&loadedSide===plan.side&&v>.44&&foot.getWorldPosition(offset).y<.059
  if(compareContacts&&practice)Object.assign(labContactTrace,{time,weight:ct.weight,length,alignment,proof,rooted,side:plan.side,surface:plan.surface,age:plan.age,gap:dist,strongWalk:plan.slowContact??false})
  // Contact verified from the procedural contact skeleton, not a guessed root offset.
  if((!plan.slowContact||loadedSide===-plan.side)&&
     (!cutPending||plan.pivot||plan.resume||plan.receive||plan.strike||plan.defense||loadedSide===-plan.side)&&(!plan.dominantCarry||loadedSide!==plan.side)&&(!ticket||proof&&!rooted&&!deepTarget)&&(!plan.defense||defending?.phase==='active')&&error<=.013&&(!(coupled>.45&&plan.possession)||length<=radius+(plan.microTurn?.010:.007))&&alignment>.86&&(!plan.receive||(dist<.39&&ball.y<.29))&&(!plan.adaptive||dist<.58)){
   const reception=plan.receive&&attempt?attempt:undefined
   shownImpact={side:plan.side,at:time,strongWalk:plan.slowContact}
   let tvx=0,tvy=0,tvz=0
   if(plan.strike){
    const kick=strikeVelocity(plan.strike,plan.dirX,plan.dirZ,plan.side,v)
    tvx=kick.x;tvy=kick.y;tvz=kick.z;rollSpin=kick.spin
    labAction={kind:plan.strike,time,vx:tvx,vy:tvy,vz:tvz,spin:rollSpin,error}
   }else if(plan.defense){
    ({vx:tvx,vy:tvy,vz:tvz}=plan.defense)
    rollSpin=0
    defense.acknowledgeContact()
    labAction={kind:plan.defense.kind,time,vx:tvx,vy:tvy,vz:tvz,error}
   }else if(reception){
    const opponent=rival?{x:rival.defender.x-p.x,z:rival.defender.z-p.z}:undefined
    const pressure=opponent?clamp((1.25-Math.hypot(opponent.x,opponent.z))/1.0,0,1):0
    const lastRequest=receiveGesture(reception.stick,{x:p.fx,z:p.fz})
    // Never label a late non-sole contact as a sole drag. Give the direction
    // requested, let the observed surface describe the movement honestly.
    if(lastRequest==='pull'&&plan.surface!=='sole')plan.receive='side'
    const timingOffset=(reception.arrived??time)-reception.intentAt
    const touch=touchOutput({stick:reception.stick,offset:timingOffset,approach:p.fx*reception.sideX+p.fz*reception.sideZ,
     pressure,balance:clamp(1-v*.35,0,1),skill:.64,weak:preferred!==plan.side,incoming:{x:ball.vx,z:ball.vz},
     facing:{x:p.fx,z:p.fz},opponent},receiveSettings)
    tvx=touch.x;tvz=touch.z
    receiveReport={kind:touch.zone,gesture:touch.gesture,surface:plan.surface,timing:touch.timing,offset:timingOffset,speed:Math.hypot(tvx,tvz),risk:touch.risk,vx:tvx,vz:tvz,time,prep:touch.prep,side:plan.side,gap:dist,error,alignment}
    plan.dirX=tvx/Math.max(.01,receiveReport.speed);plan.dirZ=tvz/Math.max(.01,receiveReport.speed)
   }else if(plan.possession){
    const c=Math.cos(rootYaw),s=Math.sin(rootYaw)
    const lane=plan.carryLane&&!plan.microTurn?clamp((plan.side*.174-lateral)*2.1,-.28,.28):0
    const push=controlPocketExit({x:plan.dirX+c*lane,z:plan.dirZ-s*lane},{x:dx,z:dz},v,!!plan.microTurn||Math.abs(cross)>.41||alongPath<.69,arcSign)
    // Taper into the usual free carry at the very edge of the first ring.
    const free=shortCarryExit({dirX:plan.dirX,dirZ:plan.dirZ,dx,dz,playerSpeed:v,desiredSpeed,assist:tightAssist,
     laneSide:plan.carryLane,strongSide:preferred,lateral,rightX:c,rightZ:-s,power:tuning.power,distance:tuning.distance})
    const amount=clamp(Math.max(zone*1.35,plan.walk?.66*walkWeight:0),0,1)
    tvx=T.MathUtils.lerp(free.x,push.x,amount);tvz=T.MathUtils.lerp(free.z,push.z,amount)
    if(coupled>.04){
     const roll=clamp(.17+desiredSpeed*1.12+Math.max(0,.29-dist)*.58+(dot<-.45?.115:0),.22,.71)
     // On an advancing touch, the foot must release a real roll even on
     // the first millimetres of stick. Leave the existing tight-turn
     // impulse untouched so a deliberate cut still fits under the body.
     const pushRoll=cleanRoll&&(!ticket||!ticket.curved&&Math.abs(arcRate)<.22)&&rawLength<.247&&!input.sprint&&!plan.microTurn&&Math.abs(arcRate)<.58&&dot>.68&&alongPath>.76
     const pace=pushRoll?Math.max(roll,clamp(.65+desiredSpeed*.60,.65,.95)):roll
     const linked=connectedTouchExit({x:plan.dirX+c*lane*.24,z:plan.dirZ-s*lane*.24},{x:dx,z:dz},pace,-plan.side)
     const link=coupled*(dot<-.45?.995:.91)
     tvx=T.MathUtils.lerp(tvx,linked.x,link);tvz=T.MathUtils.lerp(tvz,linked.z,link)
    }
   }else if(plan.tight){
    const exit=shortCarryExit({dirX:plan.dirX,dirZ:plan.dirZ,dx,dz,playerSpeed:v,desiredSpeed,
     assist:plan.microTurn?Math.max(.65,plan.tight):tightAssist,laneSide:plan.carryLane,strongSide:preferred,lateral,rightX:Math.cos(rootYaw),rightZ:-Math.sin(rootYaw),
     power:tuning.power,distance:tuning.distance})
    const touchPace=plan.microTurn?.83:1
    tvx=exit.x*touchPace;tvz=exit.z*touchPace
   }else if(plan.walk){
    // Give the ball only enough pace for one short walking stride, at the
    // real boot contact above. The ball remains free between contacts.
    const c=Math.cos(rootYaw),s=Math.sin(rootYaw)
    const lane=plan.carryLane?clamp((plan.side*.174-lateral)*1.5,-.17,.17):0
    const pace=clamp(v+.16+clamp(.36-dist,-.16,.16)*.65,.23,1.94)
    if(plan.secureWalk){
     const push=connectedTouchExit({x:plan.dirX+c*lane,z:plan.dirZ-s*lane},{x:dx,z:dz},clamp(pace,.32,1.32),-plan.side)
     tvx=push.x;tvz=push.z
    }else {tvx=(plan.dirX+c*lane)*pace;tvz=(plan.dirZ-s*lane)*pace}
   }else if(plan.adaptive&&profile&&!(plan.resume&&input.sprint)){
    const pull=plan.surface==='sole'
    const pace=softRelease(profile,v,tuning,capability,plan.side!==preferred,plan.cut,dist)*(pull?1.06:1)
    tvx=plan.dirX*pace;tvz=plan.dirZ*pace
   }else if(collect&&plan.pivot){
    // Roll under the sole. Allow for the torso continuing forward while braking.
    const pull=clamp(2.85-v*v/22,1.35,2.85)*clamp((time-(events.at(-1)?.time??-1))/.4,.74,1)
    exitSide=plan.surface==='outside'?plan.side:0
    tvx=ux*pull+exitSide*Math.cos(rootYaw)*.35;tvz=uz*pull-exitSide*Math.sin(rootYaw)*.35
    collect=0;recovery=.39
   }else if(plan.surface!=='sole'){
    const assist=plan.carryLane?0:plan.surface==='inside'?.07:plan.cut?.13-.07*sharp:.3
    const dir=new T.Vector3(plan.dirX,0,plan.dirZ).multiplyScalar(1-assist).addScaledVector(normal,assist)
    // Keep a straight touch on the strong side without accumulating lateral drift.
    const lane=lateral*preferred
    const straight=plan.surface==='laces'&&Math.abs(plan.dirX*Math.cos(rootYaw)-plan.dirZ*Math.sin(rootYaw))<.14
    // Open the contact slightly from a central ball, then cushion back from the outside.
    const aim=plan.carryLane?.195:straight?(lane<.082?.134:.042):.085
    const travel=Math.max(.65,v*.49)
    dir.addScaledVector(new T.Vector3(Math.cos(rootYaw),0,-Math.sin(rootYaw)),clamp(((plan.carryLane??preferred)*aim-lateral)/travel,plan.carryLane?-.24:-.13,plan.carryLane?.24:.13)).normalize()
    const base=Math.max(v,Math.min(desiredSpeed,v+.88))
    const strength=Math.abs(plan.cut)
    const push=smoothstep(base,3.85,5.45)
    const stride=.73+.18*base+.355*push-.035*(1-smoothstep(base,1.5,2.35))-.075*smoothstep(base,1.6,2.45)*(1-smoothstep(base,2.75,3.55))
    const releaseSpeed=base+Math.min(base*.64+.17,stride)-strength*(.26+.14*base+.32*push)
    const cushion=1-strength*.21*smoothstep(.42-(time-(events.at(-1)?.time??-1)),0,.24)
    // Short exit off the planted foot. Sprint still commits to a longer roll.
    const short=plan.cut&&!input.sprint?smoothstep(strength,.47,.94)*smoothstep(v,1,2.4):0
    const adaptiveCarry=profile&&!input.sprint&&profile.m<.61
    const shortRoll=adaptiveCarry?1-.13*(1-smoothstep(profile.m,.37,.61)):1
    const walkLimit=ballFirst&&!input.sprint&&!shielding&&handover==='player'&&alongPath>.68&&rawLength>.34?
     base+clamp(.65-(dist-.30)*1.24,.14,.56):Infinity
    const pace=Math.min(walkLimit,releaseSpeed*cushion*shortRoll,short?Math.max(1.45,v+.68-.47*short):Infinity)
    tvx=dir.x*pace;tvz=dir.z*pace
   }
   if(retainWalk&&!plan.strike&&!plan.defense&&!reception){
    const firm=cleanRoll&&(!ticket||!ticket.curved&&Math.abs(arcRate)<.22)&&rawLength<.247&&!input.sprint&&plan.possession&&!plan.microTurn&&coupled>.45&&dot>.68&&alongPath>.76
    const limit=clamp(desiredSpeed+.26,firm?.67+.12*smoothstep(rawLength,.05,.22):.25,1.53)
    const velocity=Math.hypot(tvx,tvz)
    if(velocity>limit){const scale=limit/velocity;tvx*=scale;tvz*=scale}
   }
   if(!reception&&shielding&&rival){
    const away=offset.set(p.x-rival.defender.x,0,p.z-rival.defender.z).normalize()
    const exposed=dx*away.x+dz*away.z
    const load=clamp((.36-exposed)*2.7,0,1.35)
    tvx=tvx*.52+away.x*load;tvz=tvz*.52+away.z*load
   }
   if(!reception&&rival?.carrying){rival.reclaim();$('tip').textContent=rival.result;messageUntil=time+1}
   if(exitUntil>time&&!plan.strike&&!plan.defense&&!reception){
    // A successful feint gets a short body burst, not a long push of the ball.
    const short=Math.min(1,.84/Math.max(.01,Math.hypot(tvx,tvz)))
    tvx*=short;tvz*=short
   }
   if(footIdentity&&dominantWalk&&plan.side!==preferred&&!plan.strike&&!plan.defense&&!reception){
    // Weak-foot ability affects the touch itself, not just the label in the
    // profile. Low ratings keep these unavoidable recovery touches shorter.
    const temper=1-(1-smoothstep(capability.weakFoot,.30,.67))*.14
    tvx*=temper;tvz*=temper
   }
   if(masteryHere&&ticket&&proof){
    const adjust=masteryTouch(masteryMode,{p,ball,bodyVelocity:{x:p.vx,z:p.vz},intent:{x:ux,z:uz},input:rawLength,yaw:rootYaw,support:loadedSide,feet:actor.feet,bodyPace:v},
     {x:tvx,z:tvz},!events.length)
    masteryLast=adjust;masteryTouches++
    tvx=adjust.x;tvz=adjust.z
    if(stridePocket){
     strideTrace=strideRelease({p,ball,bodyVelocity:{x:p.vx,z:p.vz},intent:{x:ux,z:uz},input:rawLength,yaw:rootYaw,support:loadedSide,feet:actor.feet,bodyPace:v},
      {pace:{x:tvx,z:tvz},side:plan.side,arc:arcRate,turning:!!(plan.microTurn||newSideIntent||fullTurnUntil>time||plan.ticket?.curved)})
     tvx=strideTrace.x;tvz=strideTrace.z
     if(strideTrace.extended)strideCount++
    }
    if(!replay&&masteryHud)refreshReplay()
   }
   if(touchExtra&&!ticket&&!plan.strike&&!plan.defense&&!reception&&!input.sprint&&!input.brake&&
    !plan.resume&&!shielding&&!freeBody&&exitUntil<=time&&handover==='player'&&
    plan.surface!=='sole'&&ball.y<.168&&v<1.53&&desiredSpeed<1.78&&rawLength>secureDead){
    const pace=Math.hypot(tvx,tvz)
    if(pace>.1){
     const rhythmDose=walkBetween&&!trainingDuel&&!receiveMode&&!defensive&&!aerial&&
      rawLength>=.245&&rawLength<=.34&&!cutPending&&!sideChange&&!microTurn&&lastThumbDot>.97&&
      (tvx*ux+tvz*uz)/pace>.91?.08:0
     const releasePace=plainWalk&&lastThumbDot>.97&&
      (tvx*ux+tvz*uz)/pace>.91?.10*(1-smoothstep(rawLength,.274,.32)):0
     const result=groundTouchPace(tvx,tvz,dx,dz,p.vx,p.vz,ux,uz,decel,touchExtra+rhythmDose+releasePace)
     const scale=result/pace
     tvx*=scale;tvz*=scale
    }
   }
    if(cutPending&&!ticket&&!plan.pivot&&!plan.resume&&!reception&&!plan.strike&&!plan.defense&&
       plan.side===preferred&&loadedSide===-plan.side&&plan.surface!=='sole'){
     const pace=Math.hypot(tvx,tvz)
     // Use the requested tangent unless it would travel into the stance
     // corridor. Keep the existing speed and rely on the same real contact.
     const reach=Math.max(.02,dist)
     const away=(ux*dx+uz*dz)/reach
     const room=clamp((dist-.17)*2.65,.03,.48)
     if(pace>.1&&away>=-room){
      tvx=ux*pace;tvz=uz*pace
     }
     cutUntil=0
    }
   if(slowCorridor&&!ticket&&plan.surface!=='sole'&&!reception){
    const was=Math.hypot(tvx,tvz)
    if(was>.14){
     // Strengthen only a proven release. In cuts keep it softer and do not
     // add roll if the ball would go back through the active leg.
     const pace=groundTouchPace(tvx,tvz,dx,dz,p.vx,p.vz,ux,uz,decel,
      sideChange||lastThumbDot<.90?.12:.060+.170*smoothstep(rawLength,.22,.295),1.72)
     tvx*=pace/was;tvz*=pace/was
    }
   }
   const mass=body.mass()
   const dvx=tvx-ball.vx,dvz=tvz-ball.vz
   if(ticket&&proof){
    const pre:[number,number,number]=[ball.vx,ball.vy,ball.vz]
    const impulse=contactResolver.resolve(ticket.id,contactTick,mass,{x:ball.vx,y:ball.vy,z:ball.vz},{x:tvx,y:ball.vy,z:tvz},2.15)
    if(impulse){
     body.applyImpulse({x:impulse[0],y:impulse[1],z:impulse[2]},true)
     if(practice)continuousImpulseCount++
     contactJournal.add({tick:contactTick,id:ticket.id,kind:'touch',foot:plan.side,support:loadedSide,surface:plan.surface,
      toi:proof.toi,gap:proof.range,alignment,slip:supportPlanner.slip,proof:proof.proof,pre,impulse,physical:limbs.bootContact(ballCollider)})
     lastContactPoint.copy(pad);lastContactImpulse.set(...impulse);visualContactTime=time
    }
   }else body.applyImpulse({x:mass*dvx,y:plan.strike||plan.defense?mass*(tvy-ball.vy):reception?-mass*ball.vy*.86:0,z:mass*dvz},true)
   if(compareContacts&&!ticket){lastContactPoint.copy(pad);lastContactImpulse.set(mass*dvx,0,mass*dvz);visualContactTime=time}
   if(plan.microTurn){
    // Put the striking foot down on the side it hit from. For an outside
    // touch this is toward the support foot, stopping short of crossing it.
    const side=plan.side,c=Math.cos(rootYaw),s=Math.sin(rootYaw)
    const support=actor.feet[side===1?1:0]
    const supportSide=side*((support.x-p.x)*c-(support.z-p.z)*s)
    const projected=side*(lateral+(tvx*c-tvz*s)*.061)
    const flank=plan.surface==='inside'?.094:-.088
    const safe=Math.min(.29,Math.max(plan.surface==='inside'?.059:.040,supportSide+.144))
    const across=side*clamp(projected+flank,safe,.390)
    const ahead=clamp(forward+(tvx*s+tvz*c)*.043-.061,.036,.342)
    plan.landing={x:p.x+c*across+s*ahead,z:p.z-s*across+c*ahead,yaw:rootYaw+side*.055}
   }
   if(nearPossession&&!plan.defense){
    handover=plan.strike?null:'player'
    if(handover==='player'){settledAt=time;if(!defenseWorkshop){labAttacking=true;defenseInUse=false;defense.reset()}}
   }
   plan.hit=true;plan.hold=0;plan.point.set(ball.x,ball.y,ball.z)
   struck=true
   if(exitUntil>time&&!plan.strike&&!plan.defense&&!reception){
    exitUntil=0;boostUntil=time+.16;fineExits++
   }
   if(bodyStyle.restart)bodyStyle.landedTouch()
   if(events.length>=512)events.shift()
   events.push({requestX:plan.dirX,requestZ:plan.dirZ,exitDir:{x:tvx/Math.max(.001,Math.hypot(tvx,tvz)),z:tvz/Math.max(.001,Math.hypot(tvx,tvz))},action:plan.strike??plan.defense?.kind,intentionalFine:plan.adaptive?finesse>.2:undefined,exit:Math.hypot(tvx,tvz),bodyLateral:plan.dirX*Math.cos(rootYaw)-plan.dirZ*Math.sin(rootYaw),pivot:plan.pivot,time,side:plan.side,surface:plan.surface,error,alignment,bootGap:length-radius,gap:dist,speed:v,deltaV:Math.hypot(dvx,dvz)})
   $('touch').textContent=(plan.strike?strikeLabels[plan.strike]:plan.defense?{stand:'Tacle debout',slide:'Tacle glissé',intercept:'Interception'}[plan.defense.kind]:label[plan.surface])+' · '+(plan.side===1?'G':'D')
   if(reception&&receiveReport){
    if(receiveReport.gesture==='cushion'&&reception.arrived===undefined&&!reception.stick.brake){
     reception.arrived=time;reception.until=time+.105
     $('receive-result').textContent='Amorti · dans les pieds'
    }else{
     const verb=receiveReport.gesture==='pull'&&receiveReport.surface==='sole'?'Tiré semelle':
      receiveReport.gesture==='side'?label[receiveReport.surface]+' du pied':receiveReport.kind
     finishReception(verb+' · '+receiveReport.timing+' · '+receiveReport.speed.toFixed(1).replace('.',',')+' m/s')
    }
   }else if(attempt)finishReception('Conduite d’origine · contact')

  }else if(plan.age>=(plan.receive?.66:plan.possession&&coupled>.45?.238:.21)){
   if(plan.ticket)contactJournal.add({tick:contactTick,id:plan.ticket.id,kind:'expired',foot:plan.side,surface:plan.surface,support:loadedSide,slip:supportPlanner.slip})
   failed++;cooldown=plan.walk||plan.possession&&coupled>.45?.115:.045;plan=null
  }
 }
 if(flight&&!freeBody){
  const surface=airbornePad(flight.kind,rootYaw)
  const last=airMemoSerial===airSerial?airMemo:surface
  const velocity={x:(surface.x-last.x)/step,y:(surface.y-last.y)/step,z:(surface.z-last.z)/step}
  const out=solveAerialContact({kind:flight.kind,ball,previous:actionBallPrevious,surface,previousSurface:last,
   surfaceVelocity:velocity,facing:{x:p.fx,z:p.fz},aim:{x:flight.x,z:flight.z}})
  airMemo.copy(surface);airMemoSerial=airSerial
  if(out){
   const mass=body.mass()
   body.applyImpulse({x:mass*(out.vx-ball.vx),y:mass*(out.vy-ball.vy),z:mass*(out.vz-ball.vz)},true)
   labAction={kind:flight.kind,time,vx:out.vx,vy:out.vy,vz:out.vz}
   $('touch').textContent={header:'Tête dirigée',chest:'Amorti poitrine',knee:'Amorti genou',head:'Amorti tête'}[flight.kind]
   struck=true;flight=null;rollSpin=0
  }
 }
 if(!struck&&Math.abs(rollSpin)>.015){
  const curl=curveImpulse(rollSpin,ball.vx,ball.vz,ball.y<radius+.026,step)
  const mass=body.mass();body.applyImpulse({x:mass*curl.dx,y:0,z:mass*curl.dz},true)
  rollSpin=curl.spin
 }
 gripNow=0
 if(!struck&&gripWanted>0&&(!plan||plan.hit)&&!flight){
  const grip=strongFootGrip(p,ball,preferred,microMagnitude,step)
  if(grip){const mass=body.mass();body.applyImpulse({x:mass*grip.dvx,y:0,z:mass*grip.dvz},true);gripNow=grip.strength}
 }
 if(latestAstra){
  const bodyMotion=continuous?continuingBody.sample(step,continuousCarry,v,ct?.weight??0):0
  if(feint&&feint.beat!==astraBeat){
   astraBeat=feint.beat;if(!feint.manual){astraFeintAt=time;astraFeintMirror=feint.lean<0}
  }
  const gait=actor.gaitPhase?.()??0, fullShot=plan?.strike&&!plan.strike.startsWith('pass')&&plan.strike!=='cross'?plan:undefined
  if(fullShot){
   const windup=clamp(fullShot.age/.110,0,1)
   const frame=fullShot.hit?42+clamp(fullShot.hold/.15,0,1)*18:29+windup*12
   astraFrame={key:'shot',at:frame/70,weight:.84,mirror:fullShot.side===1}
  }else if(!plan&&astraFrame?.key==='shot'&&labAction&&time-labAction.time<.19){
   const follow=clamp((time-labAction.time)/.19,0,1)
   astraFrame={...astraFrame,at:(42+follow*23)/70,weight:.84*(1-smoothstep(follow,.55,1))}
  }else if(feint?.manual&&feint.manualAge!==undefined&&!flight&&!shielding&&(!defending||defending.action==='none')){
   // Astra's actual upper-body performance, phased on the same supports.
   // Lower-body contact and root translation remain owned by the lab.
   astraFrame={key:'feint',at:studioFeintFrame(feint.manualAge),weight:.90*(1-.42*smoothstep(feint.manualAge,.246,.30)),mirror:feint.manualSide===1,quick:true}
  }else if(continuousCarry&&bodyMotion>.006){
   astraFrame={key:'dribble',at:gait,weight:bodyMotion}
  }else if(!flight&&!ct&&!shielding&&(!defending||defending.action==='none'||defending.action==='jockey')){
   if(freeBody&&time-astraFeintAt<.37){
    astraFrame={key:'feint',at:clamp((time-astraFeintAt)/.37,0,1),weight:.74,mirror:astraFeintMirror}
   }else if(freeBody&&microPose&&microPose.weight>.45&&v<.65&&Math.abs(heading.rate)>2.6){
    astraFrame={key:heading.rate>0?'turnRight':'turnLeft',at:microPose.phase,weight:.32}
   }else if(freeBody&&microPose&&microPose.weight>.55&&v<.9){
    const cycle=((microPose.swing===1?.5:0)+microPose.phase*.5)%1
    astraFrame={key:'micro',at:cycle,weight:.55}
   }else if(input.sprint&&v>1.5&&v<3.25){
    astraFrame={key:'burst',at:clamp((v-1.5)/1.75,0,1),weight:.52}
   }else if(v>.28){
    const key=input.sprint&&v>=3.25?'run':'runFree'
    astraFrame={key:!freeBody&&dist<.82&&v<2.8?'dribble':key,at:gait,weight:smoothstep(v,.28,.96)*.74}
   }else astraFrame=undefined
  }else astraFrame=undefined
 }
 sweepFineBoot=fineZone>.07&&handover==='player'&&dist<.43&&speedBall<.66
 sweepCloseBoot=ballFirst&&!freeBody&&!plan&&!ct&&coupled>.55&&ball.y<.17&&dist<.36&&v>.075&&speedBall<.88
 if(contactAt>=0)profiler?.add('dribbleEtContact',driveMs+performance.now()-contactAt)
 const collidersAt=profiler?.start()??-1
 guardedLimbPose=sweptLimbs&&ball.y<.98&&dist<.94&&
  (contactV2||ball.y<.28&&dist<.80&&(v<2.15&&!input.sprint||playingManual))
 const continuousLeg=contactV2&&(ball.y>=.28||v>=2.15||!!input.sprint)
 if(profileMode!=='no-colliders'){
  limbs.publish(true,sweepFineBoot||sweepCloseBoot,leanFrame,guardedLimbPose?ballCollider:undefined,continuousLeg,slowCorridor)
  if(trainingDuel)rivalLimbs?.publish(true,false,false,contactV2&&sweptLimbs&&ball.y<.98?ballCollider:undefined,true)
 }
 profiler?.end('rapierColliders',collidersAt)
 if(debug?.visible)debug.sample(ball,limbs,footJoints,loadedSide,struck, pad)
 // No positional assistance or ball tracking forces: the sphere rolls and rebounds independently.
 const bvel=body.linvel()
 const rolling=Math.hypot(bvel.x,bvel.z)
 if(!struck&&ball.y<radius+.035&&rolling>.015){
  const impulse=-body.mass()*Math.min(rolling,step*decel)/rolling
  body.applyImpulse({x:bvel.x*impulse,y:0,z:bvel.z*impulse},true);freeSteps++
 }
 syncBall()
 peakGap=Math.max(peakGap,Math.hypot(ball.x-p.x,ball.z-p.z))
 lastGap=Math.hypot(ball.x-p.x,ball.z-p.z)
 controls.setLabContext(labAttacking,handover==='player')
}
let duel:Duel|undefined,trainingDuel=false
const marker=shadows[0].clone();marker.visible=false;scene.add(marker)
let detailView=false
const renderedFeet=['left_foot','right_foot'].map(()=>new T.Vector3())
let footJoints:T.Object3D[]=[]
const shoulderLocation=new T.Vector3()
const traceForward=new T.Vector3()
const realtimeTrace=params.has('trace')&&practice?[] as Array<{at:number;yaw:number;depth:number;vx:number;vz:number;neutral:boolean;x:number;z:number}>:null
const previousBall=new T.Vector3(),lead=new T.Vector3()
let ballReady=false,hudGap=0
const profileNeutral:Input={x:0,z:0}
// Locomotion Lab. Both profiles share the rig/camera/render loop; neither
// starts Rapier, schedules touches, or reads the position of a ball.
function resetLocomotion(){
 locomotionEngine.reset();locomotionOriginal.reset()
 time=0;latestSpeed=visualSpeed=speedFX=viewDistance=0;sprintFrame=false
 locoEvent=locoPending=locoLatency=-1;controls.reset();astraFrame=undefined;astraSkin?.reset()
 Object.assign(player,{x:-9,z:0,vx:0,vz:0,fx:1,fz:0})
 actor.root.position.set(player.x,0,player.z)
 locoVisuals.ownHeading=locomotionCandidate
 actor.update(step,0,'idle',0,0,{player,snap:true,restartCycle:true,locomotion:locoVisuals,quality:2})
 actor.root.updateMatrixWorld(true)
 focus.set(player.x,.75,player.z);lead.set(0,0,0);hudGap=0
 poses.forEach(p=>p.save())
 render(1)
}
function tickLocomotion(input:Input){
 time+=step
 const p=player,ox=p.vx,oz=p.vz
 if(locomotionCandidate)locomotionEngine.tick(p,input,locomotionSettings)
 else locomotionOriginal.tick(p,input,tuning,input.analogMovement?controls.readPaceProfile():undefined)
 const state=locomotionCandidate?locomotionEngine:locomotionOriginal
 latestSpeed=state.speed;sprintFrame=state.speed>4.06
 if(locoDiag){
  const at=controls.movementEventAt()
  if(at!==locoEvent){
   locoEvent=at
   locoPending=at>=0?at:-1
  }
  if(locoPending>=0){
   const dvx=p.vx-ox,dvz=p.vz-oz,len=Math.hypot(input.x,input.z)
   const responds=len>.015?(dvx*input.x+dvz*input.z)/len>.012:Math.hypot(p.vx,p.vz)<Math.hypot(ox,oz)-.012
   const age=performance.now()-locoPending
   if(responds||age>400){locoPending=-1;if(responds&&age>=0&&age<=400)locoLatency=age}
  }
 }
 actor.root.position.set(p.x,0,p.z)
 astraPhaseBefore=actor.gaitPhase?.()??0
 actor.update(step,state.speed,state.speed>.035?'run':'idle',0,0,{player:p,snap:false,locomotion:locoVisuals,quality:2})
 const gait=actor.gaitPhase?.()??0
 astraFrame=latestAstra&&state.speed>.28?
  {key:sprintFrame?'run':'runFree',at:gait,weight:smoothstep(state.speed,.28,.96)*.74}:undefined
}
function initLocomotion(){
 document.body.classList.add('locomotion-lab')
 $('lab-subtitle').textContent='LOCOMOTION LAB'
 $('tip').textContent='Dose le joystick gauche. Fin de course : sprint. Compare A et B dans Réglages.'
 const panel=installLocomotionPanel({settings:locomotionSettings,visuals:locoVisuals,skin:locoSkin,
  variant:()=>locomotionCandidate,change:(value)=>{
   if(locomotionCandidate===value)return
   locomotionCandidate=value;resetLocomotion()
  },diagnostics:(on)=>{locoDiag=on;locoEvent=controls.movementEventAt();locoPending=locoLatency=-1},resetPose:()=>{
   // Foot-lock state resets when switching a correction; position and control do not.
   actor.update(0,latestSpeed,latestSpeed>.035?'run':'idle',0,0,{player,snap:true,locomotion:locoVisuals,quality:2})
   poses.forEach(p=>p.save())
  }})
 locoOutput=panel.output
 if(params.get('diag')==='1')panel.setDiag(true)
 $('reset').onclick=resetLocomotion
 resetLocomotion()
}
function render(dt:number,alpha=1,draw=true){
 const p=actor.root.position,withoutBall=stagedNoBall||locomotionLab
 ballMesh.visible=!withoutBall;shadows[1].visible=!withoutBall
 if(locomotionLab)center.set(p.x,radius,p.z)
 else {
  ballMesh.position.set(ball.x,ball.y,ball.z).lerp(previous,1-alpha)
  if(stagedNoBall)center.set(p.x,radius,p.z);else center.copy(ballMesh.position)
 }
 if(!ballReady||dt>=1){previousBall.copy(center);ballReady=true}
 const dx=center.x-previousBall.x,dz=center.z-previousBall.z
 const displacement=Math.hypot(dx,dz)
 if(!locomotionLab&&displacement>.00001&&displacement<1)ballMesh.rotateOnWorldAxis(offset.set(dz,0,-dx).normalize(),displacement/radius)
 previousBall.copy(center)
 marker.visible=trainingDuel
 if(duel)marker.position.set(duel.defender.x,.006,duel.defender.z)
 shadows[0].position.set(p.x,.006,p.z)
 shadows[1].position.set(center.x,.009,center.z)
 if(fluidView){
  const above=clamp((center.y-radius)/1.9,0,1)
  shadows[1].scale.setScalar(1+above*.62)
  shadows[1].material.opacity=1-above*.72
 }
 footJoints.forEach((joint,i)=>{const f=joint.getWorldPosition(renderedFeet[i]);shadows[i+2].position.set(f.x,.012,f.z);shadows[i+2].material.opacity=clamp(1-f.y*2,0,1)})
 const trackBall=ballFirst&&!receiveMode&&!withoutBall
 const followBall=locomotionLab||receiveMode||!legacyBody?0:.075
 const targetX=trackBall?center.x+clamp(p.x-center.x,-1.7,1.7)*.15:p.x+(trainingDuel?(duel!.actor.root.position.x-p.x)*.5:0)+clamp(ball.x-p.x,-1,1)*followBall
 const targetZ=trackBall?center.z+clamp(p.z-center.z,-1.45,1.45)*.15:p.z+(trainingDuel?(duel!.actor.root.position.z-p.z)*.5:0)+clamp(ball.z-p.z,-1,1)*followBall
 const leadTime=trackBall?(detailView?.025:.075):fluidView&&!trainingDuel&&!receiveMode&&!detailView?(wide?.15:.12):0
 lead.x=T.MathUtils.damp(lead.x,clamp((trackBall?ball.vx:player.vx)*leadTime,-.61,.61),8,dt)
 lead.z=T.MathUtils.damp(lead.z,clamp((trackBall?ball.vz:player.vz)*leadTime,-.55,.55),8,dt)
 focus.x=T.MathUtils.damp(focus.x,targetX+lead.x,trackBall?12.5:10,dt)
 focus.z=T.MathUtils.damp(focus.z,targetZ+lead.z,trackBall?12.5:10,dt)
 if(trackBall){
  const dx=focus.x-center.x,dz=focus.z-center.z
  const ratio=Math.min(1,(detailView?.42:.85)/Math.max(.001,Math.hypot(dx,dz)))
  focus.x=center.x+dx*ratio;focus.z=center.z+dz*ratio
 }
 if(groundFlow&&ballFirst){
  const acceleration=Math.max(0,(latestSpeed-visualSpeed)/Math.max(.016,dt))
  visualSpeed=T.MathUtils.damp(visualSpeed,latestSpeed,5,dt)
  const speed=smoothstep(latestSpeed,2.1,5.25)
  const intent=sprintFrame?speed*.74+smoothstep(acceleration,1.5,8)*.26:smoothstep(acceleration,1.6,7)*smoothstep(latestSpeed,1.1,3)*.51
  speedFX=T.MathUtils.damp(speedFX,detailView||receiveMode?0:intent,5.5,dt)
  const opacity=Math.round(speedFX*54)/1000
  if(opacity!==previousFx){groundFlow.style.opacity=String(opacity);previousFx=opacity}
 }
 const factor=Math.max(1,.77/cam.aspect)
 const wanted=Math.max((receiveMode?(wide?7:detailView?2.7:4.7):wide?7:detailView?2.12:2.86)*factor,trainingDuel?Math.max((Math.abs(duel!.defender.x-p.x)+1.6)/(.78*cam.aspect),(Math.abs(duel!.defender.z-p.z)+1.5)*2):0)
 viewDistance=viewDistance?T.MathUtils.damp(viewDistance,wanted,7,dt):wanted
 const distance=viewDistance*(1+(floatingStick&&!detailView&&!receiveMode?.037*smoothstep(latestSpeed,2.1,5.45):0))
 const lookY=(wide?.72:detailView?.85:1.00)+(trackBall?clamp(center.y-.18,0,3)*.54:0),baseY=wide?2.1:detailView?1.18:1.55
 focus.y=fluidView?T.MathUtils.damp(focus.y,lookY,9,dt):lookY
 const wantY=baseY+distance*.44
 eye.set(focus.x,fluidView&&dt<1?T.MathUtils.damp(eye.y,wantY,12,dt):wantY,focus.z+distance)
 const frame=astraFrame
 const sinceImpact=shownImpact?time-shownImpact.at-(1-alpha)*step:Infinity
 const impactEnd=shownImpact?.strongWalk?.074:.058
 const impactWeight=alignImpact&&sinceImpact>=-step&&sinceImpact<impactEnd?1-smoothstep(sinceImpact,.017,impactEnd):0
 if(profileMode!=='proxy'){
  if(frame&&(frame.key==='run'||frame.key==='runFree'||frame.key==='dribble')&&dt<1){
   const phase=astraPhaseBefore+(frame.at-astraPhaseBefore+1)%1*alpha
   astraSkin?.update({...frame,at:phase%1},dt,ballFirst&&!locomotionLab?center:undefined,profiler,profileMode,shownImpact?.side,impactWeight,continuousLeather,locomotionLab?locoSkin:undefined,contactV2,visualQuietPlant,plan&&!plan.hit?plan.side:undefined,plan&&!plan.hit?plan.age:0,loadedSide)
  }else astraSkin?.update(frame,dt,ballFirst&&!locomotionLab?center:undefined,profiler,profileMode,shownImpact?.side,impactWeight,continuousLeather,locomotionLab?locoSkin:undefined,contactV2,visualQuietPlant,plan&&!plan.hit?plan.side:undefined,plan&&!plan.hit?plan.age:0,loadedSide)
 }
 if(validation&&validationCam!=='gameplay'){
  const tx=(p.x+center.x)*.5,tz=(p.z+center.z)*.5
  if(validationCam==='side'){eye.set(tx,1.76,tz+3.65*factor);cam.position.copy(eye);cam.lookAt(tx,.72,tz)}
  else if(validationCam==='feet'){eye.set(tx, .75,tz+1.96*factor);cam.position.copy(eye);cam.lookAt(tx,.38,tz)}
  else {eye.set(tx,5.25*factor,tz+.07);cam.position.copy(eye);cam.lookAt(tx,0,tz)}
 }else{cam.position.copy(eye);cam.lookAt(focus.x,focus.y,focus.z)}
 if(contactOverlay){
  contactOverlay.group.visible=false
  if(inspectContacts){
   const side=plan?.side??shownImpact?.side??preferred,surface=plan?.surface??events.at(-1)?.surface??'inside'
   const boot=limbs.colliders.find(x=>x.part==='boot'&&x.side===side)
   worldSurface(footJoints[side===1?0:1],side,surface,viewPad,viewAxis)
   viewBall.copy(ballMesh.position)
   const visible=astraSkin?.touchPoint(viewBall,side,viewShoe)
   if(visualContactTime===time&&viewStamp!==time&&astraSkin){contactJournal.visible(astraSkin.touchGap(viewBall,side));viewStamp=time}
   if(!plan?.ticket||plan.hit)viewEnd.set(ball.x+ball.vx*.085,ball.y,ball.z+ball.vz*.085)
   contactOverlay.show(boot?{center:viewCollider.copy(boot.body.translation()),rotation:viewRotation.copy(boot.body.rotation())}:undefined,
    supportPlanner.loaded?supportPlanner.anchor:undefined,visible,viewPad,viewAxis,viewBall,plan?.ticket&&!plan.hit?predictedContact:viewEnd,
    time-visualContactTime<.18?lastContactPoint:undefined,time-visualContactTime<.18?lastContactImpulse:undefined)
  }
 }
 if(!draw)return
 if(profileMode!=='no-webgl'){
  const webglAt=profiler?.start()??-1
  profiler?.gpuStart()
  renderer.render(profileMode==='no-scene'&&emptyScene?emptyScene:scene,cam)
  profiler?.gpuEnd();profiler?.end('webglSubmit',webglAt)
 }
 hudGap-=dt
 if(locomotionLab){
  if(locoDiag&&locoOutput&&hudGap<=0){
   hudGap=.13
   const v=locomotionCandidate?locomotionEngine:locomotionOriginal
   const deg=(rad:number)=>Math.round(rad*180/Math.PI)
   locoOutput.textContent=`${locomotionCandidate?'B · Candidat':'A · Origine'} · ${locoFps||'—'} i/s · ${locoFrameMs.toFixed(1)} ms/image
Stick ${Math.round(v.raw*100)} % · ${v.target.toFixed(2)} → ${v.speed.toFixed(2)} m/s · ${v.phase}
Directions ${deg(v.requested)}° → ${deg(v.actual)}° · Réponse ${locoLatency<0?'—':Math.round(locoLatency)+' ms'}`
  }
  return
 }
 if(profileMode==='no-hud'||fluidView&&hudGap>0)return
 const hudAt=profiler?.start()??-1
 hudGap=.095
 const v=Math.hypot(player.vx,player.vz)
 const gapText=lastGap.toFixed(2).replace('.',',')+' m'
 if($('gap').textContent!==gapText)$('gap').textContent=gapText
 const timing=besideFine&&bodyStyle.held&&fineSession.moving&&fineSession.remaining>0
 controls.showFineCount(timing?fineSession.remaining:0)
 const pace=timing?'Toucher fin · '+fineSession.remaining+' appui'+(fineSession.remaining===1?'':'s')+(detailView&&firstFineSupport?(firstFineSupport===1?' →':' ←'):''):zoneControl>.14&&handover==='player'?'Porteur · contrôle serré':gripNow>.67||plan?.tight&&plan.tight>.67?'Pied fort':bodyStyle.held&&v>.34?'Corps libre':shielding?'Protection':v<.065?(cadenceUpdate&&finesse>.35&&lastGap<.86?'Appuis sur place':'Arrêt'):finesse>.35?'Toucher fin':v<.68&&adaptive&&!receiveMode?'Micro-appuis':v<1.6?'Marche':v<2.8?'Trot':v<4.2?'Course':'Sprint'
 if($('pace').textContent!==pace)$('pace').textContent=pace
 profiler?.end('hud',hudAt)
}
let chest:T.Object3D
async function start(){
 const physics=locomotionLab?undefined:Promise.all([import('@dimforge/rapier3d-compat'),import('./limb-colliders')])
 const [, , master]=await Promise.all([buildCity(scene,16,8.1,2.23,2),loadActors(true),
  params.get('skin')==='proxy'?Promise.resolve(undefined):loadAstraSkin(newYanis,latestAstra).catch(()=>latestAstra?loadAstraSkin(true):undefined)])
 setQuality('auto')
 actor=createActor(0,{skin:2,hair:2,number:10,training:true})
 scene.add(actor.root);footJoints=['left_foot','right_foot'].map(n=>actor.root.getObjectByName(n)!);poses.push(poseBuffer(actor.root));chest=actor.root.getObjectByName("chest")!
 if(master){
  const native=latestAstra&&master.animations.some(c=>c.name==='STP • Course inclinée')
  astraSkin=bindAstra(actor,master,newYanis,native,leanFrame);canvas.dataset.actor='astra';canvas.dataset.rig=native?'stp-humanoid-v2.1':newYanis?'stp-humanoid-v1':'astra-v1'
 }
 else canvas.dataset.actor='proxy'
 const modeButton=$('locomotion-switch')
 modeButton.textContent=locomotionLab?'Lab de conduite':'Locomotion Lab'
 const next=new URL(location.href)
 if(locomotionLab){next.searchParams.delete('locomotion-lab');next.searchParams.delete('version')}
 else{
  // Preserve the preview-access parameter and selected skin, not the current workshop.
  for(const key of [...next.searchParams.keys()])if(!['_vercel_share','skin','yanis'].includes(key))next.searchParams.delete(key)
  next.searchParams.set('locomotion-lab','1')
 }
 modeButton.onclick=()=>location.assign(next.href)
 if(locomotionLab){initLocomotion();$('loading').hidden=true}
 else {
 const [{default:R},{LimbColliders,configureLimbCollisionGroups}]=await physics!
 await R.init()
 world=new R.World({x:0,y:-9.81,z:0});world.timestep=step;world.maxCcdSubsteps=4
 const wall=(x:number,y:number,z:number,a:number,b:number,c:number)=>{
  world.createCollider(R.ColliderDesc.cuboid(a,b,c).setTranslation(x,y,z).setRestitution(.62).setFriction(.08))
 }
 wall(0,-.12,0,16.3,.12,8.4)
 for(const s of [-1,1]){wall(0,.8,s*8.15,16.2,.8,.05);wall(s*16.05,.8,0,.05,.8,8.2)}
 body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,radius,0).setCcdEnabled(true).setCanSleep(false))
 ballCollider=world.createCollider(R.ColliderDesc.ball(radius).setMass(.43).setRestitution(.48).setFriction(.05),body)
 configureLimbCollisionGroups(world,ballCollider);limbs=new LimbColliders(world,actor.root)
 debug=createDribbleDebug(scene)
 installDribblePanel(adaptive,tuning,receiveSettings,debug,()=>{
   ballCollider.setRestitution(tuning.restitution);ballCollider.setFriction(tuning.friction)
 })
 reset();$('loading').hidden=true
 initContactControls()
 $('reset').onclick=reset
 $('workshop').hidden=!skillDrills
 $('workshop').onclick=()=>{const panel=$('skills-panel');panel.hidden=!panel.hidden;$('workshop').setAttribute('aria-expanded',String(!panel.hidden))}
 $('close-workshop').onclick=()=>{$('skills-panel').hidden=true;$('workshop').setAttribute('aria-expanded','false')}
 select('lab-workshop').onchange=()=>setWorkshop(select('lab-workshop').value as LabControlsMode)
 $('defense-serve').onclick=()=>serveNew('defense')
 $('aerial-serve').onclick=()=>serveNew(select('aerial-feed-style').value as AerialKind)
 if(skillDrills)$('workshop-instructions').textContent=workshopText()
 $('receive').onclick=()=>setReceive(!receiveMode)
 $('feed').onclick=feed
 select('feed-model').onchange=()=>{receiveSettings.variant=select('feed-model').value==='legacy'?'legacy':'oriented';reset()}
 for(const [id,key,div,suffix] of [['feed-window','window',1000,'ms'],['feed-projection','projection',100,'%']] as const){
  const el=$(id) as HTMLInputElement
  el.oninput=()=>{receiveSettings[key]=Number(el.value)/div;$(id+'-value').textContent=el.value+' '+suffix}
 }
 if(params.has('reception'))setReceive(true)
 else $('lab-subtitle').textContent=labTitle
 $('duel').onclick=()=>{
  if(!duel){duel=new Duel(player);scene.add(duel.actor.root);poses.push(poseBuffer(duel.actor.root));rivalLimbs=new LimbColliders(world,duel.actor.root)}
  trainingDuel=!trainingDuel;wide=trainingDuel;detailView=false
  $('duel').textContent=trainingDuel?'Solo':'1 contre 1'
  $('camera').textContent=wide?'Vue large':'Vue proche'
  reset()
 }
 const footLabel=$('foot')
 const footRange=document.querySelector<HTMLInputElement>('#tune-weakfoot')
 const weakLabel=document.querySelector<HTMLOutputElement>('[for="tune-weakfoot"]')
 const refreshFoot=(save=false)=>{
  footLabel.textContent='Pied fort : '+(preferred===1?'gauche':'droit')
  if(footRange&&weakLabel){footRange.value=String(footProfile.weakFootRating);weakLabel.textContent=footProfile.weakFootRating+'/99'}
  primaryCapability.weakFoot=dualCapability.weakFoot=footProfile.weakFootRating/100
  if(save)try{localStorage.setItem(footProfileKey,JSON.stringify(footProfile))}catch{}
 }
 refreshFoot()
 footLabel.onclick=()=>{
  preferred=preferred===1?-1:1;footProfile.dominantFoot=preferred
  if(plan&&!plan.hit&&!plan.strike&&!plan.receive&&!plan.defense)plan=null
  refreshFoot(true)
 }
 if(footRange){
  footRange.oninput=()=>{footProfile.weakFootRating=footRating(footRange.valueAsNumber);refreshFoot()}
  footRange.onchange=()=>refreshFoot(true)
 }
 }
 $('camera').onclick=()=>{if(trainingDuel)wide=!wide
  else if(wide)wide=false
  else if(detailView){detailView=false;wide=true}
  else detailView=true
  $('camera').textContent=wide?'Vue large':detailView?'Vue appuis':'Vue proche'}
 $('quality').onclick=()=>setQuality(quality==='auto'?'fluid':quality==='fluid'?'sharp':'auto')
 $('slow').onclick=()=>{slow=slow===1?.5:slow===.5&&bodyMode?.25:1;$('slow').textContent=slow===1?'1×':slow===.5?'0,5×':'0,25×'}
 if(practice&&locomotionLab){
  const read=()=>{const v=locomotionCandidate?locomotionEngine:locomotionOriginal
   return {engine:{...v},p:{...player},yaw:actor.root.rotation.y,feet:actor.feet.map(f=>[f.x,f.y,f.z]),skin:canvas.dataset.rig,latency:locoLatency,fps:locoFps,frame:locoFrameMs,candidate:locomotionCandidate,visibleBall:ballMesh.visible,physics:world!==undefined}
  }
  Object.assign(window,{__locomotion:{read,reset:resetLocomotion,advance:(frames:number,input:Input)=>{for(let i=0;i<frames;i++)tickLocomotion(input);render(step,1);return read()}}})
  if(!params.has('temps-reel'))return
 }
 if(practice&&!locomotionLab){
  Object.assign(window,{__lab:{
   reset,setWorkshop,serveNew,controlOwner:(owner:boolean)=>{handover=owner?'player':null;controls.setLabContext(labAttacking,owner)},controlPhase:(attacking:boolean)=>{labAttacking=attacking;controls.setLabContext(labAttacking,handover==='player')},ballProbe:(x:number,z:number,vx:number,vz:number,y=radius+.001,vy=0)=>{
    body.setTranslation({x:player.x+x,y,z:player.z+z},true)
    body.setLinvel({x:vx,y:vy,z:vz},true);syncBall();previous.set(ball.x,ball.y,ball.z)
   },series:(frames:number,input:Input)=>Array.from({length:frames},()=>{
    tick(input)
    return {t:time,gap:lastGap,z:ball.z-player.z,v:Math.hypot(ball.vx,ball.vz),count:events.length,carrier:handover,phase:labAttacking?'attack':'defend',pace:Math.hypot(player.vx,player.vz),by:ball.y}
   }),advance:(frames:number,input:Input)=>{for(let i=0;i<frames;i++)tick(input);render(step*frames);return snapshot()},
   contactJournal:()=>contactJournal.read(),contactReplay:beginContactReplay,contactTrace:()=>({...labContactTrace}),masteryRead:()=>({last:masteryLast,touches:masteryTouches,withoutBall:stagedNoBall,mode:stridePocket?'foulee':masteryMode,stride:strideTrace,strideCount}),continuityPose:()=>({phase:actor.gaitPhase?.()??0,appui:loadedSide,yaw:actor.root.rotation.y,feet:actor.feet.map(f=>[f.x,f.y,f.z]),root:[player.x,player.z],speed:Math.hypot(player.vx,player.vz),body:astraFrame?.weight??0,rig:canvas.dataset.rig,impulses:continuousImpulseCount}),replayState:()=>({id:replay,tick:replayTick,paused:replayPaused,ended:replayEnded,cam:validationCam,rate:slow,clean:cleanView}),
   ballDepth:()=>{const q=body.translation(),r=body.rotation();return Math.max(0,...limbs.colliders.map(b=>-(ballCollider.shape.contactShape(q,r,b.shape.shape,b.body.translation(),b.body.rotation(),0)?.distance??0)))},
   tuning,snapshot,view:()=>{previous.set(ball.x,ball.y,ball.z);render(step,1)},sample:()=>controls.sample(!receiveMode),
   pose:()=>({feintFeet:feintSteps.frame.weight,feet:actor.feet.map(f=>[f.x,f.y,f.z]),root:[player.x,player.z],shoulder:chest.getWorldPosition(shoulderLocation).toArray(),rhythmSide:verticalMode?vertical.pose.swing:fineAppuis.side,beats:verticalMode?vertical.pose.beats:fineAppuis.count,
    feintLean:shoulderFeint.pose.lean,feintBeats:shoulderFeint.pose.beat,feintReversals:shoulderFeint.pose.reversals,feintUnlock:shoulderFeint.pose.unlock,
    anchorYaw:vertical.pose.feet.map(f=>f.yaw),microPlant:vertical.pose.feet.map(f=>f.planted),
    microWeight:vertical.pose.weight,microPhase:vertical.pose.phase,fineAccent:{...finePhrasing.pose},ankles:astraSkin?.ankleGap()??[],bodyLoad:bodyStyle.pose.load,bodyShoulders:bodyStyle.pose.shoulders,camera:cam.position.toArray(),focus:focus.toArray(),speedFX,yaw:actor.root.rotation.y,step:closeStep.phase,footPlan:closeStep.count,astra:!!astraSkin,vx:player.vx,vz:player.vz}),
   astraBank:()=>({clips:astraSkin?.clips,frame:astraFrame,rig:canvas.dataset.rig}),
   alignAstra:()=>{astraSkin?.update();return astraSkin?.ankleGap()??[]},
   advancePose:(input:Input)=>{tick(input);render(step,1,false);return snapshot()},
   shoePositions:()=>astraSkin?.anklePositions()??[],
   visualAnkleGap:()=>astraSkin?.ankleGap()??[],
   exactLeatherGap:()=>Math.min(astraSkin?.touchGap(ballMesh.position,1)??0,astraSkin?.touchGap(ballMesh.position,-1)??0),
   visibleLegDepth:()=>astraSkin?.legDepth(ballMesh.position)??0,
   shoeClearance:()=>astraSkin?.shoeSeparation(ballMesh.position)??null,
   leatherAudit:(frames:number,input:Input,every=2)=>{const samples=[]
    for(let i=0;i<frames;i++){tick(input);if(i%every===0){
     render(step);samples.push({t:time,gap:lastGap,left:astraSkin?.touchGap(ballMesh.position,1),right:astraSkin?.touchGap(ballMesh.position,-1),touches:events.length})
    }}
    return {samples,state:snapshot()}},
   turnAudit:(inputs:Input[])=>inputs.map(input=>{
    tick(input);const feet=actor.feet
    return {yaw:heading.yaw,x:player.x,z:player.z,gap:lastGap,bx:ball.x,bz:ball.z,pace:Math.hypot(player.vx,player.vz),contact:events.length,
     feet:feet.map(f=>[f.x,f.y,f.z]),loadedSide,carrier:handover}
   }),
   feintAudit:(side:1|-1,frames:number,move:Input={x:0,z:0},at=0)=>{const out=[]
    for(let i=0;i<frames;i++){tick({...move,techFeint:i===at?side:undefined});render(step)
     out.push({time,lean:shoulderFeint.pose.lean,clip:astraFrame,bodyFeints:buttonFeints,ball:{...ball},touches:events.length,
      ankles:astraSkin?.anklePositions(),shoulders:astraSkin?.shoulderPositions(),footLayer:feintSteps.frame.weight,
      feet:actor.feet.map(f=>[f.x,f.y,f.z]),pace:Math.hypot(player.vx,player.vz),body:[player.x,player.z]})
    }
    return out},
   collisionAudit:(inputs:Input[])=>{const out=[]
    for(const input of inputs){
     tick(input)
     const pair:{part:string,depth:number,impulse:number}[]=[]
     const currentDepth=limbs.colliders.map(b=>ballCollider.shape.contactShape(ballCollider.translation(),ballCollider.rotation(),b.shape.shape,b.body.translation(),b.body.rotation(),0)?.distance??0)
     for(const b of limbs.colliders)world.contactPair(ballCollider,b.shape,m=>{
      for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<-.001)pair.push({part:b.part,depth:-m.contactDist(i),impulse:m.contactImpulse(i)})
     })
     out.push({t:time,gap:lastGap,v:Math.hypot(player.vx,player.vz),by:ball.y,bv:Math.hypot(ball.vx,ball.vz),found:guardedLimbPose,guards:limbs.guards,pair,depth:Math.max(0,...currentDepth.map(d=>-d)),carrier:handover})
    }
    return {out,contacts:snapshot().contacts}},
   impactAudit:(frames:number,input:Input)=>{const out=[];let n=events.length
    for(let i=0;i<frames;i++){tick(input);if(events.length!==n){n=events.length;render(step);const e=events.at(-1)!;
     out.push({side:e.side,surface:e.surface,proxy:e.bootGap,visible:astraSkin?.touchGap(ballMesh.position,e.side),time:e.time})}}
    return out},
   visibleAnkles:()=>{astraSkin?.update();return astraSkin?.anklePositions()??[]},
   visibleFootHeadings:()=>{astraSkin?.update();return astraSkin?.footHeadings()??[]},
   visibleLegs:()=>{astraSkin?.update();return {ankles:astraSkin?.anklePositions()??[],knees:astraSkin?.kneePositions()??[]}},
   visibleShoulders:()=>{astraSkin?.update();return astraSkin?.shoulderPositions()??[]},
   limbContacts:()=>[...limbs.colliders,...(rivalLimbs?.colliders??[])].flatMap(b=>{
    const out:{side:number;part:string;dist:number;impulse:number}[]=[]
    world.contactPair(ballCollider,b.shape,m=>{
     for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<.008)out.push({side:b.side,part:b.part,dist:m.contactDist(i),impulse:m.contactImpulse(i)})
    })
    return out
   }),
   graphics:()=>({scale,fluidView,width:canvas.width,height:canvas.height,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,quality,eco})
  }})
  if(!realtimeTrace&&(!compareContacts||!params.has('replay-clock')))return
  if(realtimeTrace)Object.assign(window,{__renderTrace:realtimeTrace})
 }
 if(profiler){
  const proxyMeshes:T.SkinnedMesh[]=[]
  if(astraSkin)actor.root.traverse(o=>{if(o instanceof T.SkinnedMesh)proxyMeshes.push(o)})
  const selection=select('lab-workshop')
  const change=(mode:Isolation)=>{
   profileMode=mode
   if(astraSkin)astraSkin.root.visible=mode!=='proxy'
   for(const mesh of proxyMeshes)mesh.visible=mode==='proxy'
   // Reload before treating a diagnostic scene as a normal match.
   reset()
  }
  profileHud=attachProfiler(profiler,()=>profiler.report({quality,scale,workshop:selection.value,
   width:canvas.width,height:canvas.height,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}),change)
  window.addEventListener('pointermove',ev=>{
   if(!profiler.active||!(ev.target instanceof Element)||!ev.target.closest('#lab-pad')||ev.timeStamp<=0)return
   const age=performance.now()-ev.timeStamp
   if(age>=0&&age<250)profiler.add('pointer',age)
  })
  Object.assign(window,{__profile:{begin:(seconds=600,mode:Isolation='normal')=>{change(mode);profiler.restart(mode,seconds)},
   read:()=>profiler.report({quality,width:canvas.width,height:canvas.height,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})}})
 }
 let prev=performance.now(),accum=0,elapsed=0,frames=0,shown=0,renderAt=-Infinity,lowWindows=0,misses=0
 let frameInput:Input={x:0,z:0}
 let halfCadenceFrames=0,quietHalfFrames=0
 const tickSamples:number[]=[],drawSamples:number[]=[]
 const p95=(v:number[])=>v.sort((a,b)=>a-b)[Math.max(0,Math.ceil(v.length*.95)-1)]??0
  const sampleLive=()=>{
   const at=profiler?.start()??-1
   if(locomotionLab&&locomotionCandidate){controls.sampleLocomotion(locoInput);return locoInput}
   const result=profileMode==='no-input'?profileNeutral:controls.sample(!receiveMode)
   profiler?.end('input',at)
   return result
  }
 function animate(now:number){
  const wall=clamp((now-prev)/1000,0,.33);prev=now
  if(document.hidden){profiler?.interrupt();accum=elapsed=frames=shown=misses=halfCadenceFrames=quietHalfFrames=0;renderAt=now;requestAnimationFrame(animate);return}
  profiler?.onRaf(now)
  const cpuAt=profiler?.start()??-1
  const simAt=profiler?.start()??-1
  // At normal refresh the simulation still steps at 60 Hz. Do not spend a
  // second processing a tab/background stall or start a self-amplifying backlog.
  accum=Math.min(accum+wall*slow,step*4)
  const activePoses=fluidView&&!trainingDuel?1:poses.length
  if(!fluidView)frameInput=sampleLive()
  const candidateHalf=mobileFlow&&!autoBefore&&wall>=.0305&&wall<=.0367
  const tickAt=perfDiag||candidateHalf?performance.now():0
  accum=driveLabSteps(accum,step,()=>fluidView?sampleLive():frameInput,input=>{
   frameInput=input
   if(!locomotionLab)previous.set(ball.x,ball.y,ball.z)
   for(let i=0;i<activePoses;i++)poses[i].save()
   if(locomotionLab)tickLocomotion(input)
   else if(replay&&validation){if(!replayPaused)advanceReplay()}
   else if(replay){
    const fixture=contactReplays[replay] as Replay
    if(replayTick<fixture.count)tick({...replaySample(replay,replayTick++),analogMovement:!replay.startsWith('circle')&&!replay.startsWith('offset')})
    else{if(replayLabel)replayLabel.textContent='Terminé · '+fixture.label;replay=undefined}
   }else tick(input)
  })
  if(perfDiag)tickSamples.push(performance.now()-tickAt)
  profiler?.end('simulation',simAt)
  // Restore delivery on each display callback, as in the early fluid build.
  // The old interval divided fast callback streams by two (110 Hz -> 55).
  // Keep the old gate only for a controlled comparison on the same handset.
  const minInterval=cadenceBefore&&mobileFlow&&quality!=='sharp'&&wall<.0098?.0135:
   !fluidView&&lowWindows>=2&&quality!=='sharp'?.0315:0
  if((now-renderAt)/1000>=minInterval){
   const drawAt=perfDiag?performance.now():0
   const visualDt=clamp((now-renderAt)/1000,0,.10),alpha=validation&&replayPaused?1:accum/step
   const prepAt=profiler?.start()??-1
   for(let i=0;i<activePoses;i++)poses[i].display(alpha)
   const prepMs=prepAt<0?0:performance.now()-prepAt
   if(profileMode!=='no-webgl')profiler?.onFrame(now)
   render(visualDt,alpha)
   if(realtimeTrace&&profileMode!=='no-webgl'){
    traceForward.set(0,0,1).applyQuaternion(actor.root.quaternion)
    if(realtimeTrace.length>=420)realtimeTrace.shift()
    realtimeTrace.push({at:now,yaw:Math.atan2(traceForward.x,traceForward.z),depth:traceForward.z,
     vx:player.vx,vz:player.vz,neutral:Math.hypot(frameInput.x,frameInput.z)<.06,x:player.x,z:player.z})
   }
   const restoreAt=profiler?.start()??-1
   for(let i=0;i<activePoses;i++)poses[i].restore()
   if(restoreAt>=0)profiler?.add('poseInterpolation',prepMs+performance.now()-restoreAt)
   if(perfDiag)drawSamples.push(performance.now()-drawAt)
   renderAt=now;shown++
  }
  if(candidateHalf){
   halfCadenceFrames++
   if(performance.now()-tickAt<12)quietHalfFrames++
  }
  elapsed+=wall;frames++;if(wall>.022)misses++
  if(elapsed>=1.15){
   const fps=frames/elapsed, shownFps=Math.round(shown/elapsed)
   const quietHalfRate=fps>=28.8&&fps<=31.2&&halfCadenceFrames>=frames*.90&&quietHalfFrames>=frames*.85
   halfCadenceFrames=quietHalfFrames=0
   if(locomotionLab){if(locoDiag){locoFps=shownFps;locoFrameMs=1000/fps}}
   else $('fps').textContent=shownFps+' i/s'+(perfDiag?
    ` · écran ${Math.round(fps)} · étape ${p95(tickSamples).toFixed(1)} ms · rendu CPU ${p95(drawSamples).toFixed(1)} ms`:'')
   tickSamples.length=drawSamples.length=0
   profileHud?.(shownFps)
   if(fluidView&&quality!=='sharp'&&!profiler){
    const next=pacing.observe(fps,misses/frames,mobileFlow,quietHalfRate)
    if(next!==scale){
     scale=next
     if(quality==='auto'){
      if(scale<=.80)autoEconomy=true
      else if(scale===1&&!mobile)autoEconomy=false
      const nextEco=autoEconomy
      if(eco!==nextEco){
       eco=nextEco
       for(const n of detailNames){const detail=scene.getObjectByName(n);if(detail)detail.visible=!eco}
      }
     }
     resize()
    }
   }else if(!profiler&&quality!=='sharp'){
    lowWindows=fps<38?lowWindows+1:Math.max(0,lowWindows-1)
    if(quality==='auto'&&!autoEconomy&&fps<46){autoEconomy=true;setQuality('auto')}
    else if(fps<44&&scale>.67){scale=Math.max(.65,scale-.14);resize()}
   }
   elapsed=frames=shown=misses=0
  }
  profiler?.end('cpu',cpuAt)
  requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}
function snapshot(){return {footProfile:{...footProfile},limbGuards:limbs.guards,phase:labAttacking?'attack':'defend',technical:{bodyFeints:buttonFeints,code:techCode,combo:techCombo,count:techCount},defenseInUse,carrier:handover,zoneControl,fineStanding,fineAnchor:anchoredFine,fineLeft:fineSession.left,fineRemaining:fineSession.remaining,fineMoving:fineSession.moving,firstFineSupport,fineCue:cueUntil>time,fineExits,fineBurst:boostUntil>time,microNudges,lastMicroNudge,solidBootHits,workshop,labAction,rollSpin,gripNow,bodyFree:bodyStyle.held,bodyResume:bodyStyle.restart,slow,fine:finesse,microWeight:vertical.pose.weight,support:loadedSide,receive:receiveMode?{active:!!attempt,arrival:attempt?.arrived??null,report:receiveReport??null,miss:receiveMiss,launches:receiveLaunches}:null,shielding,duel:trainingDuel&&duel?{steals:duel.steals,beaten:duel.beaten,recoveries:duel.recoveries,carrying:duel.carrying,d:{...duel.defender}}:null,feints:shoulder.count,shoulder:shoulder.side,result:trainingDuel?duel?.result:'',p:{...player},ball:{...ball},gap:lastGap,peakGap,time,contacts:[...events],failed,positionUpdates,freeSteps,plan:plan?{side:plan.side,surface:plan.surface,age:plan.age,hold:plan.hold,hit:plan.hit,landing:plan.landing,possession:plan.possession}:null}}
start().catch(e=>{$('loading').textContent='Impossible de charger le laboratoire. Recharge la page.';console.error(e)})
