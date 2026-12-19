import {touchscreen} from './touch'
import './controls.css'
import {MovementAnchor,movementPace,cityMovementPace} from './movement-stick'
import {makeFootballPaceProfile,type FootballPaceProfile} from './lab-physical-profile'
import {TechnicalStick} from './technical-stick'
import {DefensivePress} from './defensive-press'
import {attachDualPanel,loadDual,type DualSettings} from './lab-control-panel'
import type { Input, Match } from './sim'

export const LAB_STICK_TRAVEL=.43

type Shot = 'pass' | 'shoot' | 'cross'
type Hold = 'sprint' | 'shield' | 'brake' | 'fine' | 'jockey' | 'teamPress'
type Button = Shot | Hold | 'call' | 'tackle' | 'feint' | 'slide' | 'intercept' | 'header' | 'cushion'
export type LabControlsMode='adaptive'|'finish'|'lab-defense'|'aerial'
type Mode = 'city-defend'|'dual-attack'|'dual-defend'|LabControlsMode | 'training' | 'attack' | 'support' | 'defend' | 'free'
const labels: Record<Button, string> = {
  pass:'Passe', shoot:'Tir', cross:'Centre', call:'Appel', tackle:'Tacle', feint:'Feinte',
  shield:'Protéger', brake:'Freiner', sprint:'Sprint', fine:'Toucher fin',jockey:'Crabe',teamPress:'Pressing',slide:'Glissé',intercept:'Intercepter',header:'Tête',cushion:'Amortir',
}
const layouts: Record<Mode, (Button | null)[]> = {
  'city-defend':['teamPress','jockey','tackle',null,null],
  'dual-attack':['cross','pass','shoot',null,null],
  'dual-defend':['intercept',null,'tackle','jockey',null],
  adaptive:['sprint','shield','fine','brake',null],
  finish:['sprint','pass','shoot','fine',null],
  'lab-defense':['slide','jockey','tackle','intercept',null],
  aerial:['sprint','cushion','header',null,null],
  training:['sprint','shield',null,'brake',null],
  attack: ['sprint','pass','shoot','shield','feint'],
  support:['sprint','call',null,'shield',null],
  defend: ['sprint',null,'tackle','brake',null],
  free:   ['sprint','pass','shoot','brake',null],
}
const tapKeys: Record<string, Button> = {
  KeyJ:'pass', KeyK:'shoot',KeyX:'cross', KeyL:'feint', Space:'tackle', KeyE:'call',KeyV:'slide',KeyB:'intercept',KeyH:'header',KeyU:'cushion',
}
const heldKeys = new Set([
  'KeyA','KeyS','KeyW','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight',
  'ShiftLeft','ShiftRight','KeyF','KeyC','KeyR','F1','KeyG','KeyQ',
])

/** Return a unit-disc vector, preserving partial stick deflection. */
function axis(x: number, z: number) {
  const d = Math.hypot(x,z)
  if (d < .06) return { x:0, z:0 }
  const gain=d<1?(d-.06)/(.94*d):1/d
  return { x:x*gain, z:z*gain }
}

export class Controls {
  private keys = new Set<string>()
  private taps: Partial<Input> = {}
  private move = axis(0,0)
  private aiming = axis(0,0)
  private mode?: Mode
  private buttons: HTMLButtonElement[]
  private releases: (()=>void)[] = []
  private holds = new Set<Hold>()
  private aimPointer?: number
  private readonly el: HTMLElement
  private outerSteps=0
  private autoSprint=false
  private outerBlend=0
  private collective=false
  private readonly releaseRight: (()=>void)[] = []
  matchMode(){
    this.collective=true
    this.el.dataset.cityPhase=this.labAttacking?'attack':'defend'
    this.syncDualLayout()
  }
  private dualOwner=true
  private cityAlly=false
  private cancelPassSlot?:()=>void
  private labAttacking=true
  private phaseEpoch=0
  private dualSuspended=false
  private desiredLayout:Mode|undefined
  private dualSettings?:DualSettings
  private physicalProfile?:FootballPaceProfile
  readPaceProfile(){return this.physicalProfile}
  private technical?:TechnicalStick
  private defensePress?:DefensivePress
  private techDraw?:HTMLElement
  private techVisual?:HTMLElement
  private rightRadius=0
  private lastTechX=0;private lastTechZ=0
  private leftDraw?:HTMLElement
  private leftRoot?:HTMLElement
  private leftCentreX=0;private leftCentreZ=0;private lastCentreX=0;private lastCentreZ=0
  private leftRadius=0;private lastLeftX=0;private lastLeftZ=0
  private labMode:LabControlsMode='adaptive'

  showFineCount(remaining:number){
    const button=this.dualActive()?this.techVisual:this.buttons.find(b=>b.dataset.act==='fine')
    if(!button)return
    const value=remaining?String(remaining):undefined
    if(button.dataset.remaining===value)return
    if(value)button.dataset.remaining=value
    else delete button.dataset.remaining
  }

  constructor(el: HTMLElement, training=false, private fineEnabled=false, private joystickSprint=false, private floatingStick=false, private dual=false) {
    this.el = el
    if(dual){this.dualSettings=loadDual();this.technical=new TechnicalStick();this.defensePress=new DefensivePress()}
    el.classList.add('stp-pad')
    el.classList.toggle('has-touch', touchscreen())
    el.innerHTML = `
      <div class="stp-stick" id="move-joystick" aria-label="Déplacement et vitesse"><i></i></div>
      ${this.floatingStick?'<div class="stp-stick-target" aria-hidden="true"></div>':''}
      ${dual?'<div class="stp-technical" role="application" aria-label="Joystick technique : maintenir le centre pour Toucher fin, coup latéral pour Feinte de corps"><i></i><small>Fin</small></div>':''}
      <div class="stp-buttons">
        ${layouts.attack.map(()=>'<button type="button" tabindex="-1"><span></span><i></i></button>').join('')}
      </div>
      <div class="stp-keys">
        <span><b>ZQSD</b> ou <b>↑←↓→</b> Bouger</span><span><b>Maj</b> Sprint</span>
        <span><b>J</b> Passe</span><span><b>K</b> Tir</span><span><b>L</b> Feinte</span>
        <span><b>E</b> Appel</span><span><b>F</b> Protéger</span>
        <span><b>C</b> Freiner</span><span><b>Espace</b> Tacle</span>
      </div>`
    this.buttons = Array.from(el.querySelectorAll('button'))
    if(this.floatingStick)el.classList.add('floating-stick')
    this.bindStick(el.querySelector<HTMLElement>('.stp-stick')!,el.querySelector<HTMLElement>('.stp-stick-target')??undefined)
    for (const btn of this.buttons) this.bindButton(btn)
    if(dual){
      this.bindTechnical(el.querySelector<HTMLElement>('.stp-technical')!)
      this.syncDualLayout()
      attachDualPanel(el,this.dualSettings!,()=>{this.physicalProfile=makeFootballPaceProfile(this.dualSettings!)})
      document.addEventListener('visibilitychange',this.onVisibility)
      window.addEventListener('resize',this.reset)
    }else this.layout(training?(this.fineEnabled?'adaptive':'training'):'support')
    if(this.fineEnabled){
      const hints=el.querySelector('.stp-keys')!
      hints.innerHTML='<span><b>Flèches</b> Bouger</span><span><b>Maj</b> Sprint</span><span><b>R</b> Toucher fin</span><span><b>F</b> Protéger</span><span><b>C</b> Freiner</span>'
    }
    window.addEventListener('keydown', this.key)
    window.addEventListener('keyup', this.key)
    window.addEventListener('blur', this.reset)
  }

  private key = (ev: KeyboardEvent) => {
    const code = ev.code
    if ((code==='F1'||['KeyV','KeyB','KeyH','KeyU','KeyG'].includes(code))&&!this.fineEnabled || !heldKeys.has(code) && !tapKeys[code]) return
    if (ev.type === 'keyup') {
      this.keys.delete(code)
      return
    }
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLSelectElement || ev.target instanceof HTMLTextAreaElement) return
    ev.preventDefault()
    if (ev.repeat) return
    this.keys.add(code)
    if(this.fineEnabled&&(code==='KeyR'||code==='F1'))this.taps.fineTap=true
    const tap = this.collective&&code==='KeyJ'&&this.cityAlly?'call':tapKeys[code]
    if(tap&&!(this.collective&&tap==='intercept')&&(!this.collective||this.actionLegal(tap,this.labAttacking)))this.taps[tap]=true
  }

  private bindStick(root: HTMLElement, target=root){
    const knob = root.querySelector('i')!
    const floating=target!==root
    if(this.dual){this.leftDraw=knob;this.leftRoot=root}
    let captured: number | undefined
    let x0=0,y0=0,radius=1,vw=0,vh=0,cx=0,cy=0
    const anchor=new MovementAnchor()
    const sample = (ev: PointerEvent) => {
      if (captured !== ev.pointerId) return
      if(this.dualSettings){
        anchor.move(this.dualSettings.kind,ev.clientX,ev.clientY,radius,this.dualSettings.recentre/100,vw,vh)
        if(anchor.x!==x0||anchor.y!==y0){
         x0=anchor.x;y0=anchor.y
         this.leftCentreX=x0-cx;this.leftCentreZ=y0-cy
        }
      }
      const x=ev.clientX-x0,z=ev.clientY-y0,len=Math.hypot(x,z)
      let travel=radius
      if(floating&&len>.001){
        // Near a screen edge, retain a usable throw in that direction.
        const ex=x>0?vw-x0:x0,ez=z>0?vh-y0:y0
        travel=Math.max(radius*.68,Math.min(radius,
         Math.abs(x)>.01?(ex-5)*len/Math.abs(x):Infinity,
         Math.abs(z)>.01?(ez-5)*len/Math.abs(z):Infinity))
      }
      if(this.dualSettings){
        const m=len/travel*this.dualSettings.leftSensitivity/100,dead=this.dualSettings.leftDead/100
        const norm=m<=dead?0:Math.min(1,(m-dead)/(1-dead))/Math.max(.001,len)
        this.move.x=x*norm;this.move.z=z*norm
      }else {
        this.move=axis(x/travel,z/travel)
        knob.style.transform=`translate3d(${this.move.x*radius}px,${this.move.z*radius}px,0)`
      }
    }
    const clear = () => {
      this.move=axis(0,0)
      knob.style.transform=''
      root.style.transform=''
      this.leftCentreX=this.leftCentreZ=this.lastCentreX=this.lastCentreZ=0
      root.classList.remove('pressed')
      captured=undefined
    }
    this.releases.push(clear)
    target.onpointerdown = ev => {
      ev.preventDefault()
      if(captured!==undefined)return
      const rect=root.getBoundingClientRect()
      cx=rect.x+rect.width*.5;cy=rect.y+rect.height*.5
      radius=rect.width*(floating?LAB_STICK_TRAVEL:.34);this.leftRadius=radius
      if(this.dualSettings){anchor.begin(this.dualSettings.kind,ev.clientX,ev.clientY,cx,cy);x0=anchor.x;y0=anchor.y}
      else {x0=floating?ev.clientX:cx;y0=floating?ev.clientY:cy}
      vw=window.innerWidth;vh=window.innerHeight
      captured=ev.pointerId
      target.setPointerCapture(captured)
      root.classList.add('pressed')
      if(floating){
       this.leftCentreX=this.lastCentreX=x0-cx;this.leftCentreZ=this.lastCentreZ=y0-cy
       root.style.transform=`translate3d(${x0-cx}px,${y0-cy}px,0)`
      }
      sample(ev)
    }
    target.onpointermove=sample
    target.onpointerup=target.onpointercancel=target.onlostpointercapture=ev=>{
      if(ev.pointerId===captured)clear()
    }
    target.oncontextmenu=()=>false
  }

  private onVisibility=()=>{if(document.hidden)this.reset()}
  private dualActive(){return this.dual&&!this.dualSuspended&&this.labMode!=='aerial'}
  private syncDualLayout(){
    const active=this.dualActive()
    this.el.classList.toggle('dual-active',active)
    this.layout(active?(this.labAttacking?'dual-attack':this.collective?'city-defend':'dual-defend'):this.labMode)
  }
  setLabContext(attacking:boolean,owner:boolean,ally=false){
    if(!this.dual)return
    const possessionChanged=this.dualOwner!==owner||this.cityAlly!==ally
    this.dualOwner=owner;this.cityAlly=ally
    if(this.labAttacking===attacking){
      if(this.collective&&attacking&&possessionChanged){
        this.cancelPassSlot?.()
        this.mode=undefined;this.syncDualLayout()
      }
      return
    }
    this.labAttacking=attacking;this.phaseEpoch++
    if(this.collective){
      this.el.dataset.cityPhase=attacking?'attack':'defend'
      // The left thumb stays captured; an action from the old phase cannot
      // remain visible, keep blocking a slot, or fire on release.
      this.releaseRight.forEach(clear=>clear())
      this.technical?.reset()
    }
    if(attacking){this.holds.delete('jockey');this.holds.delete('teamPress');if(this.collective)this.keys.delete('KeyQ')}
    else {this.holds.delete('shield');this.holds.delete('brake')}
    this.defensePress?.reset()
    this.syncDualLayout()
  }
  suspendDual(on:boolean){
    if(!this.dual||this.dualSuspended===on)return
    this.dualSuspended=on;this.technical?.reset();this.defensePress?.reset();this.syncDualLayout()
  }
  private technicalLegal(){return this.dualActive()&&this.labAttacking&&this.dualOwner}
  private bindTechnical(root:HTMLElement){
    const gesture=this.technical!,knob=root.querySelector('i')!
    this.techDraw=knob;this.techVisual=root
    let pointer:number|undefined,x=0,z=0,range=1
    const release=(cancel:boolean)=>{
      gesture.up(cancel)
      pointer=undefined
      root.classList.remove('pressed')
      knob.style.transform=''
    }
    const cancel=()=>{
      const id=pointer
      release(true)
      if(id!==undefined&&root.hasPointerCapture(id))root.releasePointerCapture(id)
    }
    this.releases.push(cancel)
    this.releaseRight.push(cancel)
    root.onpointerdown=e=>{
      if(pointer!==undefined||!this.dualActive()||this.collective&&!this.labAttacking)return
      e.preventDefault()
      const r=root.getBoundingClientRect()
      range=r.width*.43;this.rightRadius=range;x=e.clientX;z=e.clientY
      const dx=x-(r.x+r.width*.5),dz=z-(r.y+r.height*.5)
      const central=dx*dx+dz*dz<range*range*.37
      gesture.down(e.timeStamp,this.technicalLegal(),central,this.dualActive()&&this.labAttacking)
      pointer=e.pointerId
      root.setPointerCapture(pointer);root.classList.add('pressed')
    }
    root.onpointermove=e=>{
      if(e.pointerId!==pointer)return
      const dx=e.clientX-x,dz=e.clientY-z,d=Math.hypot(dx,dz)
      const v=d/range*this.dualSettings!.rightSensitivity/100,dead=this.dualSettings!.rightDead/100
      const scale=v<=dead?0:Math.min(1,(v-dead)/(1-dead))/Math.max(.001,d)
      gesture.move(e.timeStamp,dx*scale,dz*scale)
    }
    root.onpointerup=e=>{if(pointer===e.pointerId)release(false)}
    root.onpointercancel=root.onlostpointercapture=e=>{if(pointer===e.pointerId)release(true)}
    root.oncontextmenu=()=>false
  }
  private actionLegal(action:Button,attacking:boolean){
    if(!this.dualActive())return true
    if(action==='pass'||action==='shoot'||action==='cross')return attacking&&this.labAttacking&&(action!=='pass'||!this.collective||this.dualOwner)
    if(action==='call')return this.collective&&attacking&&this.labAttacking&&this.cityAlly
    if(action==='shield'||action==='brake')return false
    if(action==='tackle'||action==='slide'||action==='intercept'||action==='jockey'||action==='teamPress')return !attacking&&!this.labAttacking
    return true
  }

  private bindButton(btn: HTMLButtonElement) {
    // Capture the meaning on contact. A turnover mid-drag must never convert
    // a shot into a tackle, and pointer cancellation must never fire a kick.
    let captured: number | undefined
    let action: Button | undefined
    let displayed=btn
    let x = 0, z = 0, attackAtDown=true, epochAtDown=0
    const setAim = (ev: PointerEvent) => {
      if (ev.pointerId !== this.aimPointer || ev.pointerId !== captured) return
      const dx = ev.clientX - x, dz = ev.clientY - z
      const show = Math.hypot(dx,dz) > 8
      this.aiming = show ? axis(dx/34,dz/34) : axis(0,0)
      btn.classList.toggle('aiming', show)
      btn.style.setProperty('--angle', Math.atan2(dz,dx)+'rad')
    }
    const clear = () => {
      if (action === 'sprint' || action === 'shield' || action === 'brake' || action === 'fine' || action === 'jockey' || action === 'teamPress') this.holds.delete(action)
      if (captured === this.aimPointer) {
        this.aimPointer = undefined
        this.aiming = axis(0,0)
      }
      captured = action = undefined
      displayed.classList.remove('pressed','aiming')
      displayed=btn
      if(this.dual&&this.desiredLayout){this.mode=undefined;this.layout(this.desiredLayout)}
      else this.mode = undefined
    }
    const cancel=()=>{
      const id=captured
      clear()
      if(id!==undefined&&btn.hasPointerCapture(id))btn.releasePointerCapture(id)
    }
    this.releases.push(cancel)
    this.releaseRight.push(cancel)
    if(btn===this.buttons[1])this.cancelPassSlot=()=>{if(captured!==undefined)cancel()}
    btn.onpointerdown = ev => {
      ev.preventDefault()
      if (captured !== undefined) return
      const next = btn.dataset.act as Button
      if(!next||!this.actionLegal(next,this.labAttacking))return
      if ((next === 'pass' || next === 'shoot'||next==='cross') && this.aimPointer !== undefined) return
      captured = ev.pointerId
      action = next
      attackAtDown=this.labAttacking;epochAtDown=this.phaseEpoch
      btn.setPointerCapture(captured)
      btn.classList.add('pressed')
      if(action==='fine')this.taps.fineTap=true
      if (action === 'sprint' || action === 'shield' || action === 'brake' || action === 'fine' || action === 'jockey' || action === 'teamPress') this.holds.add(action)
      else if (action === 'pass' || action === 'shoot'||action==='cross') {
        this.aimPointer = captured
        x = ev.clientX
        z = ev.clientY
      } else if(this.dualActive()&&action==='tackle'){
        const request=this.defensePress!.press(ev.timeStamp)
        if(request!=='none'&&this.actionLegal(action,attackAtDown)){
          this.taps[request]=true
          if(request==='slide')this.taps.dualSlide=true
        }
      } else if(action!=='call'&&this.actionLegal(action,attackAtDown))this.taps[action] = true
    }
    btn.onpointermove = ev=>{
      if(this.fineEnabled&&ev.pointerId===captured&&(action==='sprint'||action==='fine')){
        const under=document.elementFromPoint(ev.clientX,ev.clientY)?.closest<HTMLButtonElement>('[data-act="sprint"],[data-act="fine"]')
        const next=under?.dataset.act
        if(under&&under!==displayed&&(next==='fine'||next==='sprint')&&next!==action&&
           this.el.contains(under)&&!this.holds.has(next)){
          this.holds.delete(action);this.holds.add(next)
          if(next==='fine')this.taps.fineTap=true
          displayed.classList.remove('pressed');displayed=under;displayed.classList.add('pressed');action=next
        }
      }
      setAim(ev)
    }
    btn.onpointerup = ev => {
      if (ev.pointerId !== captured) return
      if (action && (action === 'pass' || action === 'shoot'||action==='cross')&&this.actionLegal(action,attackAtDown)&&(!this.dual||epochAtDown===this.phaseEpoch)) {
        setAim(ev)
        this.taps[action] = true
        this.taps.aimX = this.aiming.x
        this.taps.aimZ = this.aiming.z
      }
      if(action==='call'&&epochAtDown===this.phaseEpoch&&this.actionLegal(action,attackAtDown))this.taps.call=true
      clear()
    }
    btn.onlostpointercapture = btn.onpointercancel = ev => {
      if (ev.pointerId === captured) clear()
    }
    btn.oncontextmenu = () => false
  }

  private layout(mode: Mode) {
    this.desiredLayout=mode
    if (mode === this.mode) return
    this.mode = mode
    this.buttons.forEach((btn, i) => {
      if (btn.classList.contains('pressed')) return
      const cityPass=this.collective&&mode==='dual-attack'&&i===1
      const action=cityPass&&this.cityAlly?'call':this.joystickSprint&&layouts[mode][i]==='sprint'?null:layouts[mode][i]
      btn.disabled=cityPass&&!this.dualOwner&&!this.cityAlly
      btn.hidden = !action
      if (!action) { delete btn.dataset.act; return }
      btn.dataset.act = action
      btn.querySelector('span')!.textContent = mode==='city-defend'&&action==='jockey'?'Frein':labels[action]
      if(cityPass)btn.setAttribute('aria-label',action==='call'?'Appel de balle':'Passe')
      else btn.removeAttribute('aria-label')
    })
  }

  setLabMode(mode:LabControlsMode){
    this.labMode=mode
    this.reset()
    if(this.dual)this.syncDualLayout();else this.layout(mode)
    this.el.dataset.labMode=mode
    const hints=this.el.querySelector('.stp-keys')!
    const label=mode==='finish'?'<b>J</b> Passe · <b>K</b> Tir':mode==='lab-defense'?'<b>G</b> Crabe · <b>Espace</b> Tacle · <b>V</b> Glissé · <b>B</b> Intercepter':mode==='aerial'?'<b>H</b> Tête · <b>U</b> Amortir':'<b>R</b> Toucher fin · <b>F</b> Protéger · <b>C</b> Freiner'
    hints.innerHTML='<span><b>Flèches</b> Bouger</span><span>'+label+'</span>'
  }
  private stableAt=0
  update(m: Match) {
    if(m.owner>=0||m.receiving)this.stableAt=m.elapsed
    if (m.owner === 0 || m.receiving) this.layout('attack')
    else if (m.owner < 0) {
      // Ignore brief rebounds between two stable contexts.
      if(this.mode && this.mode!=='free' && m.elapsed-(this.stableAt??0)<.075)return
      this.layout('free')
    }
    else this.layout(m.players[m.owner].team === 0 ? 'support' : 'defend')
  }

  sample(allowAutoSprint=true): Input {
    const held = (k:string) => +this.keys.has(k)
    const wasd = axis(held('KeyD')-held('KeyA'),held('KeyS')-held('KeyW'))
    const arrows = axis(held('ArrowRight')-held('ArrowLeft'),held('ArrowDown')-held('ArrowUp'))
    const primary = (this.move.x || this.move.z) ? this.move : wasd
    const separate = primary.x || primary.z
    const aim = this.aimPointer !== undefined || !separate ? this.aiming : arrows
    const tech=this.technical
    const physicalFine=tech?.update(performance.now(),this.technicalLegal(),this.dualActive()&&this.labAttacking)??false
    if(this.leftRoot&&(this.lastCentreX!==this.leftCentreX||this.lastCentreZ!==this.leftCentreZ)){
      this.lastCentreX=this.leftCentreX;this.lastCentreZ=this.leftCentreZ
      this.leftRoot.style.transform=`translate3d(${this.leftCentreX}px,${this.leftCentreZ}px,0)`
    }
    if(this.leftDraw&&(this.lastLeftX!==this.move.x||this.lastLeftZ!==this.move.z)){
      this.lastLeftX=this.move.x;this.lastLeftZ=this.move.z
      this.leftDraw.style.transform=`translate3d(${this.move.x*this.leftRadius}px,${this.move.z*this.leftRadius}px,0)`
    }
    if(this.techDraw&&tech&&(this.lastTechX!==tech.x||this.lastTechZ!==tech.z)){
      this.lastTechX=tech.x;this.lastTechZ=tech.z
      this.techDraw.style.transform=`translate(${tech.x*this.rightRadius}px,${tech.z*this.rightRadius}px)`
    }
    const fine=physicalFine || this.holds.has('fine') || this.keys.has('KeyR') || this.keys.has('F1')
    const brake=this.holds.has('brake') || this.keys.has('KeyC')
    const shield=this.holds.has('shield') || this.keys.has('KeyF')
    if(this.joystickSprint){
      // A quick touch of the rim is still a run; hold it briefly to sprint.
      // Different enter/exit thresholds prevent rapid toggling at the edge.
      const tilt2=this.move.x*this.move.x+this.move.z*this.move.z
      const eligible=allowAutoSprint&&(this.labMode==='adaptive'||this.labMode==='finish')
      if(!eligible||brake||shield||tilt2<.86*.86){this.autoSprint=false;this.outerSteps=0}
      else if(!this.autoSprint){
        this.outerSteps=tilt2>=.94*.94&&!fine&&!this.taps.fineTap&&!tech?.fineTap?this.outerSteps+1:0
        this.autoSprint=this.outerSteps>=7
      }
    }
    if(this.floatingStick){
      const tilt=Math.hypot(this.move.x,this.move.z)
      const wanted=this.autoSprint?Math.max(.20,Math.min(1,(tilt-.86)/.14)):0
      this.outerBlend+=.17*(wanted-this.outerBlend)
    }
    const input: Input = {
      ...(separate ? primary : arrows), aimX:aim.x, aimZ:aim.z,
      sprint: this.autoSprint || this.holds.has('sprint') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      ...(this.floatingStick&&this.autoSprint&&{sprintEffort:this.outerBlend}),
      shield, brake,
      ...(this.fineEnabled&&{fine,jockey:this.holds.has('jockey') || this.keys.has('KeyG')}),
      ...this.taps,
      ...(this.collective&&!this.labAttacking&&{teamPress:this.holds.has('teamPress')||this.keys.has('KeyQ')}),
    }
    if(this.dualSettings&&(this.move.x!==0||this.move.z!==0)){
      const amount=Math.hypot(this.move.x,this.move.z),curve=this.dualSettings.curve/100
      const pace=this.collective
        ?cityMovementPace(amount,curve,allowAutoSprint&&this.joystickSprint&&!brake&&!shield&&!fine)
        :movementPace(amount,curve,this.outerBlend)
      if(pace>=0)input.movePace=pace
      input.analogMovement=true
    }
    if(tech){
      if(tech.fineTap)input.fineTap=true
      if(tech.fineRelease)input.fineRelease=true
      if(tech.feint&&this.dualActive()&&this.labAttacking)input.techFeint=tech.feint
      if(tech.gesture&&this.technicalLegal()){
        input.techGesture=tech.gesture;input.techCombo=tech.combo;input.techX=tech.intentX;input.techZ=tech.intentZ
      }
      tech.clearEdges()
    }
    if(this.dualActive()){
      if(this.labAttacking){input.jockey=input.dualSlide=input.tackle=input.slide=input.intercept=input.brake=input.shield=undefined;if(!this.collective||!this.cityAlly)input.call=undefined;if(this.collective&&!this.dualOwner)input.pass=undefined}
      else {input.shield=input.cross=input.pass=input.shoot=input.call=undefined}
    }
    this.taps = {}
    return input
  }

  reset = () => {
    this.taps = {}
    this.keys.clear()
    this.holds.clear()
    this.defensePress?.reset();this.technical?.reset()
    this.outerSteps=0;this.autoSprint=false;this.outerBlend=0
    this.releases.forEach(clear => clear())
    this.technical?.reset()
  }

  dispose() {
    this.reset()
    window.removeEventListener('keydown', this.key)
    window.removeEventListener('keyup', this.key)
    window.removeEventListener('blur', this.reset)
    window.removeEventListener('resize',this.reset);document.removeEventListener('visibilitychange',this.onVisibility)
    this.el.replaceChildren()
    this.el.classList.remove('stp-pad','has-touch')
  }
}

