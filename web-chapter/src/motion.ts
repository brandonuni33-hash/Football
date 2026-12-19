import {continuousPhaseAdvance} from './movement-continuity'
import {AnimationClip,AnimationMixer,Group,MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import type {ShoulderPose} from './shoulder-feint'
import type {VerticalFrame} from './vertical-appuis'
import type {BodyPose} from './body-ball-dissociation'
import type {TweakGait} from './adaptive-dribble'
import {SupportLeg} from './legs'
import type {StepTarget} from './close-step'
import type {ContactTarget} from './contact-target'
import type {Match,Player} from './sim'

const {damp,clamp,smoothstep}=MathUtils
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
// Stride in metres, time in contact per leg as a fraction of a full stride.
// Same landmarks as the analytic poses in tools/gaits.py.
const gait:Record<string,[number,number]>={
 closeCarry:[1.58,.42],runningCarry:[2.29,.32],longPush:[2.94,.27],
 walk:[1.28,.56],jog:[1.84,.36],run:[2.48,.30],sprint:[3.04,.255],
 accelerate:[2.18,.315],dribble:[2.10,.34],strafeLeft:[1.03,.39],
 strafeRight:[1.03,.39],backpedal:[1.38,.40]}
const modes=['idle','walk','jog','run','sprint']
const knots=[.07,1.28,2.42,3.88,5.63]
const gestures=new Set(['turn','brake','tackle','feint','shield','save','pass','shoot','control'])
export type LabPose={kind:'slide'|'header'|'chest'|'head'|'knee';weight:number;side?:1|-1}
export type MotionInput={footwork?:boolean;seconds?:number;stride?:number;cycleMix?:number;speed?:number;workshopPose?:LabPose,inverse:Matrix4,forward:number,receiveSide:number,training?:boolean,braceFoot?:boolean,preserveFoot?:boolean,keepFootLane?:boolean,microPose?:VerticalFrame,adaptive?:TweakGait,stepTarget?:StepTarget,contact?:ContactTarget,boot?:Player['boot'],mirror:number,ball?:Match['ball']}
import type {FineAccent} from './fine-phrasing'
export type Frame={cityLocomotion?:boolean;keeperStance?:number;continuousCarry?:boolean;restartCycle?:boolean;fineGuard?:number;fineAccent?:FineAccent;workshopPose?:LabPose,preserveFoot?:boolean,keepFootLane?:boolean,shoulderFeint?:ShoulderPose,microPose?:VerticalFrame,noCarry?:boolean,bodyPose?:BodyPose,braceFoot?:boolean,adaptive?:TweakGait,fake?:number,sharp?:number,intent?:number,stepTarget?:StepTarget,player:Player,ball:Match['ball'],snap:boolean,quality:number,training?:boolean,contact?:ContactTarget}

// State machine arbitration is separate from movement. Only the simulation can move the root.
export function makeMotion(model:Group,root:Group,clips:AnimationClip[],index:number,footwork=false){
 const mixer=new AnimationMixer(model)
 const tracks=clips.map(clip=>{
  const action=mixer.clipAction(clip).play()
  action.paused=true
  action.enabled=false
  return {name:clip.name,duration:clip.duration,action,weight:0,age:0}
 })
 const get=(name:string)=>model.getObjectByName(name)!
 const hips=get('hips'),spine=get('spine'),neck=get('neck'),chest=get('chest')
 const arms=[get('left_upper_arm'),get('right_upper_arm')]
 const legs=[new SupportLeg(model,1),new SupportLeg(model,-1)]
 // Restore the authored rotations before re-sampling. AnimationMixer skips
 // identical tracks, so procedural offsets would otherwise accumulate at rest.
 const binds=tracks[0].action.getClip().tracks.filter(t=>t.name.endsWith('.quaternion')).map(t=>{
  const bone=get(t.name.split('.')[0])
  return {bone,q:bone.quaternion.clone()}
 })
 const pelvis=new Vector3().copy(hips.position)
 const info:MotionInput={inverse:new Matrix4(),forward:0,mirror:1,receiveSide:-1}
 const localBall=new Vector3(),neutralFoot=new Quaternion()
 const target:Record<string,number>={}
 let phase=(.16+index*.287)%1,elapsed=index*.87,velocity=0,previous=0
 let cycleMix=0
 let shift=0,rhythmHip=0,rhythmChest=0,shoulders=0,bracing=0,lean=0,yawRate=0,bank=0,drive=0,focus=0,state='idle',age=0,lastX=0,lastZ=0,ready=false
 const mirror=Math.sign(model.scale.x)
 function update(dt:number,speed:number,request='idle',_turn=0,actionTime=0,frame?:Frame){
  dt=clamp(dt,0,.1)
  if(frame?.restartCycle){
   phase=(.16+index*.287)%1;elapsed=index*.87
   shift=rhythmHip=rhythmChest=shoulders=bracing=lean=yawRate=bank=drive=focus=0
   state='idle';age=0
   for(const tr of tracks){tr.weight=tr.age=0;tr.action.enabled=false}
  }
  const p=frame?.player
  const dx=root.position.x-lastX,dz=root.position.z-lastZ
  const teleport=!ready||frame?.snap||dx*dx+dz*dz>1.8
  lastX=root.position.x;lastZ=root.position.z
  const desired=p?Math.atan2(p.fx,p.fz):root.rotation.y
  let turn=delta(desired,root.rotation.y)
  if(teleport){
   cycleMix=0; yawRate=bank=drive=0
   root.rotation.y=desired;turn=0;velocity=previous=speed
   for(const leg of legs)leg.reset()
   ready=true
  }
  const strideDistance=teleport?0:Math.min(Math.hypot(dx,dz),dt*7)
  const rate=dt>0&&p&&!teleport?strideDistance/dt:speed
  const measured=clamp(MathUtils.lerp(speed,rate,.74),0,7)
  velocity=damp(velocity,measured,22,dt)
  const accel=clamp((velocity-previous)/Math.max(.008,dt),-17,17)
  previous=velocity
  const pivot=Math.abs(turn)>1.65&&velocity>1.1
  const strike=request==='shoot'||request==='pass'
  if(p){
   // A reversal takes several planted steps. A strike has a shorter alignment window.
   const cap=strike?16:pivot?10.4:8.6
   if(Math.abs(turn)>2.94&&Math.abs(yawRate)>2)turn=Math.sign(yawRate)*Math.abs(turn)
   yawRate=damp(yawRate,clamp(turn*14,-cap,cap),strike?35:22,dt)
   root.rotation.y+=clamp(yawRate*dt,-Math.abs(turn),Math.abs(turn))
  }
  const yaw=root.rotation.y
  const lateral=p?(p.vx*Math.cos(yaw)-p.vz*Math.sin(yaw))*mirror:0
  const forward=p?(p.vx*Math.sin(yaw)+p.vz*Math.cos(yaw)):speed
  const invSpeed=1/Math.max(.2,speed)
  const sideways=smoothstep(Math.abs(lateral)*invSpeed,.32,.94)
  const reverse=smoothstep(-forward*invSpeed,.18,.9)
  const running=smoothstep(velocity,.07,1.18)
  const active=gestures.has(request)?request:pivot?'turn':accel< -7&&velocity>1?'brake':'move'
  const entering=active!==state||teleport
  if(entering){state=active;age=0}
  else age+=dt
  if(p&&gestures.has(request))age=actionTime
  elapsed+=dt
  for(const t of tracks)target[t.name]=0
  let k=0
  while(k<3&&velocity>knots[k+1])k++
  const scale=clamp((velocity-knots[k])/(knots[k+1]-knots[k]),0,1)
  target[modes[k]]=1-scale;target[modes[k+1]]=scale
  const mix=(name:string,w:number)=>{
   if(w<=0)return
   for(const t of tracks)target[t.name]*=1-w
   target[name]+=w
  }
  mix('accelerate',smoothstep(accel,2,13)*.68*running)
  // At sprint pace keep the long base stride underneath the shorter touches.
  if(request==='dribble')mix('dribble',running*(.87-smoothstep(velocity,3.4,5.55)*.60))
  if(frame?.training&&!frame.noCarry&&frame.ball&&root.position.distanceToSquared(localBall.set(frame.ball.x,0,frame.ball.z))<1.6){
   const push=smoothstep(velocity,3.8,5.25)
   // Keep the walk/trot/run base readable through the dribble layer in City.
   // The loaded foot, contact target and stride phase still come from the same solver.
   const baseGait=frame.cityLocomotion?1-.40*smoothstep(velocity,1.05,2.45):1
   mix('closeCarry',baseGait*.72*running*(1-smoothstep(velocity,1.55,2.9)))
   mix('runningCarry',baseGait*.77*smoothstep(velocity,1.55,2.9)*(1-push))
   mix('longPush',push*.82)
  }
  mix(lateral>0?'strafeLeft':'strafeRight',sideways*running)
  mix('backpedal',reverse*running)
  let intensity=0
  switch(state){
   case 'pass': case 'shoot':intensity=1-smoothstep(age,.145,.38);break
   case 'tackle':intensity=1-smoothstep(age,.21,.49);break
   case 'control':intensity=(.88-.29*running)*(1-smoothstep(age,.07,.235));break
   case 'shield':intensity=.97-running*.36;break
   case 'save':intensity=1-smoothstep(age,.31,.55);break
   case 'feint':intensity=(.88-.56*running)*(1-smoothstep(age,.29,.43));break
   case 'turn':intensity=.68*(1-smoothstep(age,.14,.33));break
   case 'brake':intensity=(.40+.25*smoothstep(-accel,1,13))*(1-smoothstep(age,.10,.34));break
  }
  if(intensity)mix(state,intensity)
  // Normalized, interruptible crossfade; all moving clips share one foot phase.
  const blend=teleport?1:1-Math.exp(-dt*(strike?53:state==='control'?31:state==='move'?16:24))
  let total=0,stride=0,stance=0,walking=0,gesture=0
  for(const tr of tracks){
   let w=tr.weight+(target[tr.name]-tr.weight)*blend
   if(w<.002)w=0
   tr.weight=w;total+=w
   if(!w)continue
   const spec=gait[tr.name]
   if(spec){stride+=spec[0]*w;stance+=spec[1]*w;walking+=w}
   else if(tr.name!=='idle')gesture+=w
  }
  const tweak=frame?.adaptive
  const strideBase=walking>.002?stride/walking:2.4
  const microStride=tweak?MathUtils.lerp(tweak.strideMin,Math.max(tweak.strideMin,tweak.strideMax),smoothstep(velocity,.06,2.4))/tweak.cadence:strideBase
  let strideLength=tweak?MathUtils.lerp(strideBase,microStride,tweak.weight):strideBase
  const stanceBase=walking>.002?stance/walking:.33
  let support=tweak?MathUtils.lerp(stanceBase,.585,tweak.weight):stanceBase
  if(footwork){
   const fwd=smoothstep(forward,.14,.67)*(1-sideways)*(1-reverse)*(1-gesture)
   cycleMix=damp(cycleMix,fwd,24,dt)
   // During slow walking idle and walk share the same contact distance.
   // Shorten the loaded interval before the trailing leg reaches extension.
   const steady=smoothstep(velocity,.18,.81)
   strideLength=MathUtils.lerp(strideLength,clamp(.24+velocity*.94,.30,1.30),
    (1-smoothstep(velocity,.72,1.55))*steady*cycleMix)
   support=MathUtils.lerp(support,.555-.205*smoothstep(velocity,.85,2.33)-.13*smoothstep(velocity,2.33,5.45),cycleMix)
  }
  const size=Math.max(.82,Math.abs(model.scale.y*root.scale.y))
  const phaseStart=phase
  const distance=frame?strideDistance:dt*velocity
  phase=(phase+(frame?.continuousCarry?continuousPhaseAdvance(dt,distance,strideLength*size):Math.min(distance/(strideLength*size),dt*2.52)))%1
  if(frame?.microPose&&frame.microPose.weight>.025&&(!footwork||!frame.shoulderFeint?.manual)){
   // Match the source gait to the moving leg while blending back to locomotion.
   const mp=frame.microPose,preferred=((mp.swing===1?.59:.09)+mp.phase*.41)%1
   const err=((preferred-phase+1.5)%1)-.5
   phase=(phase+clamp(err,-dt*2.6,dt*2.6)*mp.weight+1)%1
  }
  if(frame?.contact && frame.contact.weight>0 && velocity>.25){
   const preferred=frame.contact.side===1?.86:.36
   const error=((preferred-phase+1.5)%1)-.5
   phase=(phase+clamp(error,-dt*.68,dt*.68)*frame.contact.weight+1)%1
  }
  if((frame?.continuousCarry||footwork)&&((phase-phaseStart+1.5)%1)-.5<0)phase=phaseStart
  for(const tr of tracks){
   const a=tr.action
   a.enabled=tr.weight>0
   if(!a.enabled)continue
   a.setEffectiveWeight(tr.weight/total)
   if(gait[tr.name])a.time=phase*tr.duration
   else if(tr.name==='idle'||tr.name==='shield')a.time=elapsed%tr.duration
   else{
    tr.age=state===tr.name?age:tr.age+dt
    a.time=Math.min(tr.duration-.00001,tr.age*(tr.name==='turn'?1.92:tr.name==='feint'?1.18:1))
   }
  }
  for(const b of binds)b.bone.quaternion.copy(b.q)
  hips.position.copy(pelvis)
  mixer.update(0)
  for(const b of binds)b.q.copy(b.bone.quaternion)
  pelvis.copy(hips.position)
  model.updateWorldMatrix(true,false)
  info.inverse.copy(model.matrixWorld).invert()
  info.footwork=footwork;info.seconds=dt;info.stride=strideLength;info.speed=velocity
  info.cycleMix=cycleMix
  if(footwork){
   // Continuous weight acceptance, even across a clip or speed boundary.
   const load=Math.cos(2*Math.PI*(phase-support*.5))
   const shift=cycleMix*(1-(frame?.microPose?.weight??0))
   hips.position.x+=shift*load*(.014+.008*(1-smoothstep(velocity,1,3)))
   hips.position.y-=shift*(.011+.014*load*load)
   hips.rotateZ(.023*shift*load)
   chest.rotateZ(-.038*shift*load)
   spine.rotateX(.088*shift*smoothstep(velocity,2,5.5))
   neck.rotateX(-.068*shift*smoothstep(velocity,2,5.5))
   const drive=shift*smoothstep(velocity,1.8,5.2)
   const armPhase=Math.cos(phase*2*Math.PI+.35)
   arms[0].rotateX(.21*drive*armPhase)
   arms[1].rotateX(-.21*drive*armPhase)
   chest.rotateY(.048*armPhase*drive)
   neck.rotateY(-.04*armPhase*drive)
  }
  info.ball=frame?.ball
  info.forward=forward
  info.mirror=mirror
  info.boot=p?.boot
  info.training=frame?.training
  info.workshopPose=frame?.workshopPose
  info.adaptive=tweak
  info.microPose=frame?.contact&&!frame.contact.microTurn?undefined:frame?.microPose
  if(info.microPose){
   const mp=info.microPose
   hips.position.x+=mp.load*(footwork&&frame?.shoulderFeint?.manual?.014:.034)
   hips.position.y-=mp.weight*.021
   hips.rotateZ(-mp.load*.062)
   chest.rotateZ(mp.load*(footwork&&frame?.shoulderFeint?.manual?.04:.092))
   chest.rotateY(-mp.load*.049)
   for(const side of ['left_','right_'])for(const name of ['forefoot','toe']){
    const joint=get(side+name)
    if(joint)joint.quaternion.slerp(neutralFoot,mp.weight)
   }
  }
  if(frame?.fineGuard){
   const w=frame.fineGuard
   hips.position.y-=w*.013
   arms[0].rotateZ(-w*.058);arms[1].rotateZ(w*.058)
  }
  const phrase=frame?.fineAccent
  if(phrase?.side&&phrase.hint>.012){
   const w=phrase.hint,side=phrase.side*mirror
   // First show weight over the planted leg, opening the near shoulder
   // toward the eventual exit without moving the player by itself.
   hips.position.x-=side*w*.014
   spine.rotateZ(side*w*.057)
   chest.rotateY(side*w*.112)
   arms[side===1?0:1].rotateZ(-side*w*.085)
  }
  if(phrase?.side&&phrase.weight>.012){
   const w=phrase.weight,side=phrase.side*mirror
   // Keep the planted ankle and the world motion intact: the near shoulder
   // and chest move over the chosen exit, then settle on the following beat.
   hips.position.x+=side*w*.018
   spine.rotateX(w*.087);spine.rotateZ(-side*w*.080)
   chest.rotateX(w*.089);chest.rotateZ(-side*w*.101)
   neck.rotateX(-w*.035)
  }
  info.braceFoot=frame?.braceFoot
  info.preserveFoot=frame?.preserveFoot
  info.keepFootLane=frame?.keepFootLane
  info.contact=frame?.contact
  info.stepTarget=frame?.contact?undefined:frame?.stepTarget
  const neckFeint=frame?.shoulderFeint
  if(neckFeint&&Math.abs(neckFeint.lean)>.002){
   // Head and pelvis don't both snap with the shoulders. The shoulder
   // nearest the feint drops and comes forward relative to the hips.
   const load=neckFeint.lean,turn=neckFeint.turn
   spine.rotateZ(-load*.111)
   chest.rotateZ(-load*.275)
   chest.rotateY(turn)
   chest.rotateX(neckFeint.drop*2.7)
   hips.position.y-=neckFeint.drop*(neckFeint.manual?.64:.33)
   if(neckFeint.manual){
    hips.position.x+=load*.052
    hips.rotateY(turn*.29)
   }
   neck.rotateZ(load*.091)
   const engaged=load>0?0:1
   arms[engaged].rotateZ(-load*.27)
   arms[1-engaged].rotateX(neckFeint.drop*3)
  }
  const bodyPose=frame?.bodyPose
  if(bodyPose&&bodyPose.weight>.025){
   // Continuous weight shift, synchronized with the gait underneath.
   // The loaded ankle stays pinned by SupportLeg; the upper body can feint.
   const load=bodyPose.load
   hips.position.x+=load*.045
   hips.position.y-=bodyPose.lean
   hips.rotateY(bodyPose.hip)
   spine.rotateZ(-load*.13)
   chest.rotateY(bodyPose.shoulders*(1-.50*Math.min(1,Math.abs(neckFeint?.lean??0))))
   chest.rotateZ(-load*.05)
   arms[load>=0?0:1].rotateZ(-load*.24)
  }
  const f=info.stepTarget
  if(teleport)shift=rhythmHip=rhythmChest=0
  shift=damp(shift,f?.rhythm?f.load??0:0,26,dt)
  rhythmHip=damp(rhythmHip,f?.rhythm?f.hip:0,24,dt)
  rhythmChest=damp(rhythmChest,f?.rhythm?f.shoulder:0,21,dt)
  if(Math.abs(shift)+Math.abs(rhythmHip)+Math.abs(rhythmChest)>.001){
   hips.position.x-=shift*.027
   hips.rotateY(rhythmHip*(tweak?.pelvis??1))
   chest.rotateY(rhythmChest*(tweak?.torso??1))
   chest.rotateZ(-shift*.077)
   arms[0].rotateZ(-rhythmChest*.66);arms[1].rotateZ(-rhythmChest*.66)
  }
  if(f){
   hips.position.y-=f.weight*.012
   if(!f.rhythm){
    hips.rotateY(f.hip*(tweak?.pelvis??1))
    chest.rotateY(f.shoulder*(tweak?.torso??1))
    hips.position.x-=f.side*f.weight*.018
   }
  }
  if(tweak){
   // Reuse authored walk/carry poses. Lower the pelvis; the floor solver
   // turns the offset into knee flexion without sinking the boots.
   const posture=tweak.fine*.041+tweak.weight*running*.016
   hips.position.y-=posture
   spine.rotateX(posture*.98)
  }
  if(frame?.training&&frame.contact){
   const load=frame.contact.weight*(frame.contact.pivot||frame.contact.surface==='sole'?1:.45)
   hips.position.y-=.051*load
   hips.position.x-=frame.contact.side*.042*load
   chest.rotateZ(frame.contact.side*.066*load)
   if(frame.contact.surface==='inside'&&!frame.contact.pivot){
    const twist=frame.contact.side*frame.contact.weight
    hips.rotateY(twist*(.18+.23*(frame.contact.sweep??0)))
    chest.rotateY(-twist*.16)
    arms[frame.contact.side===1?1:0].rotateZ(-twist*.24)
   }
  }
  if(frame?.training){
   const c=frame.contact
   const cut=frame.intent||c?.cut||0
   const pressure=c?.cut?c.weight:0
   if(teleport)lean=shoulders=bracing=0
   shoulders=damp(shoulders,frame.fake||0,23,dt)
   bracing=damp(bracing,frame.sharp||0,frame.sharp?21:10,dt)
   hips.position.y-=bracing*.036+Math.abs(shoulders)*.026
   hips.position.x+=shoulders*.048
   spine.rotateZ(-shoulders*.21)
   chest.rotateY(shoulders*.21)
   chest.rotateZ(-shoulders*.085)
   neck.rotateZ(shoulders*.14)
   lean=damp(lean,cut,cut?17:9,dt)
   const load=Math.abs(lean)*.032+pressure*.028
   hips.position.y-=load
   hips.position.x+=lean*.047
   spine.rotateZ(-lean*.155)
   chest.rotateY(lean*.245*(tweak?.torso??1))
   neck.rotateY(lean*.14)
   arms[0].rotateZ(Math.max(0,-lean)*.37+load*2)
   arms[1].rotateZ(-Math.max(0,lean)*.37-load*2)
  }
  const special=frame?.workshopPose
  if(special?.kind==='slide'){
   const w=special.weight
   hips.position.y-=w*.34;hips.position.z-=w*.15
   spine.rotateX(-w*.68);chest.rotateZ(w*.17)
   arms[0].rotateZ(-w*.61);arms[1].rotateZ(w*.41)
  }else if(special?.kind==='knee'){
   hips.position.y-=special.weight*.029
   hips.position.x-=(special.side??-1)*special.weight*.036
   spine.rotateZ((special.side??-1)*special.weight*.084)
  }else if(special){
   const w=special.weight
   chest.rotateX((special.kind==='header'?.17:-.13)*w)
   neck.rotateX((special.kind==='header'?.15:-.08)*w)
   hips.position.y-=w*.019
  }
  if(frame?.keeperStance){
   hips.position.y-=.105*frame.keeperStance
   spine.rotateX(.13*frame.keeperStance)
   chest.rotateX(.075*frame.keeperStance)
  }
  let gaze=0
  if(info.ball){
   const b=info.ball
   localBall.set(b.x,b.y,b.z).applyMatrix4(info.inverse)
   if(entering&&active==='control')info.receiveSide=localBall.x>.036?1:-1
   if(localBall.lengthSq()>.04)gaze=clamp(Math.atan2(localBall.x,localBall.z),-.7,.7)
  }
  focus=damp(focus,gaze,7,dt)
  bank=damp(bank,-mirror*yawRate*running*.018,11,dt)
  drive=damp(drive,clamp(accel*.009,-.15,.12),10,dt)
  spine.rotateX(drive);spine.rotateZ(bank)
  chest.rotateY(clamp(turn*mirror*.17,-.27,.27));chest.rotateZ(bank*.34)
  neck.rotateY(focus*.52+Math.sin(elapsed*1.72)*.052)
  neck.rotateX(-drive*.65+.028*Math.sin(elapsed*2.47))
  hips.position.y-=Math.min(.035,Math.abs(bank)*.15+Math.abs(drive)*.11)
  if(state==='feint'){
   const fake=running*Math.sin(Math.min(1,age/.41)*Math.PI*2)
   chest.rotateZ(-.215*fake);hips.position.x+=.052*fake
   arms[0].rotateZ(.41*Math.max(0,fake));arms[1].rotateZ(.41*Math.min(0,fake))
  }
  if(strike){
   const lunge=smoothstep(age,0,.076)*(1-smoothstep(age,.076,.29))
   hips.position.z+=.117*lunge
   hips.position.y-=.03*lunge
  }
  for(let i=0;i<2;i++){
   arms[i].rotateZ(Math.sin(elapsed*3.47+index+i*1.87)*.043+bank*.35)
   arms[i].rotateX(Math.cos(elapsed*2.67+i*2.42)*.05)
  }
  if(frame?.training&&frame.contact){
   const prefix=frame.contact.side===1?'left_':'right_'
   for(const name of ['forefoot','toe']){
    const joint=get(prefix+name)
    if(joint)joint.quaternion.slerp(neutralFoot,frame.contact.weight)
   }
  }
  const detail=index===0||frame?.quality!==0
  for(const leg of legs)leg.solve(phase,support,walking,state==='move'?request:state,age,gesture,info,detail)
 }
 return {update,legs,gaitPhase:()=>phase,dispose(){mixer.stopAllAction();mixer.uncacheRoot(model)}}
}
