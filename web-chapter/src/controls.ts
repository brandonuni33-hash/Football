import {touchscreen} from './touch'
import './controls.css'
import type { Input, Match } from './sim'

export const LAB_STICK_TRAVEL=.43

type Shot = 'pass' | 'shoot'
type Hold = 'sprint' | 'shield' | 'brake' | 'fine' | 'jockey'
type Button = Shot | Hold | 'call' | 'tackle' | 'feint' | 'slide' | 'intercept' | 'header' | 'cushion'
export type LabControlsMode='adaptive'|'finish'|'lab-defense'|'aerial'
type Mode = LabControlsMode | 'training' | 'attack' | 'support' | 'defend' | 'free'
const labels: Record<Button, string> = {
  pass:'Passe', shoot:'Tir', call:'Appel', tackle:'Tacle', feint:'Feinte',
  shield:'Protéger', brake:'Freiner', sprint:'Sprint', fine:'Toucher fin',jockey:'Crabe',slide:'Glissé',intercept:'Intercepter',header:'Tête',cushion:'Amortir',
}
const layouts: Record<Mode, (Button | null)[]> = {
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
  KeyJ:'pass', KeyK:'shoot', KeyL:'feint', Space:'tackle', KeyE:'call',KeyV:'slide',KeyB:'intercept',KeyH:'header',KeyU:'cushion',
}
const heldKeys = new Set([
  'KeyA','KeyS','KeyW','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight',
  'ShiftLeft','ShiftRight','KeyF','KeyC','KeyR','F1','KeyG',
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
  private labMode:LabControlsMode='adaptive'

  showFineCount(remaining:number){
    const button=this.buttons.find(b=>b.dataset.act==='fine')
    if(!button)return
    const value=remaining?String(remaining):undefined
    if(button.dataset.remaining===value)return
    if(value)button.dataset.remaining=value
    else delete button.dataset.remaining
  }

  constructor(el: HTMLElement, training=false, private fineEnabled=false, private joystickSprint=false, private floatingStick=false) {
    this.el = el
    el.classList.add('stp-pad')
    el.classList.toggle('has-touch', touchscreen())
    el.innerHTML = `
      <div class="stp-stick" id="move-joystick" aria-label="Déplacement et vitesse"><i></i></div>
      ${this.floatingStick?'<div class="stp-stick-target" aria-hidden="true"></div>':''}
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
    this.layout(training?(this.fineEnabled?'adaptive':'training'):'support')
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
    const tap = tapKeys[code]
    if (tap) this.taps[tap] = true
  }

  private bindStick(root: HTMLElement, target=root){
    const knob = root.querySelector('i')!
    const floating=target!==root
    let captured: number | undefined
    let x0=0,y0=0,radius=1,vw=0,vh=0
    const sample = (ev: PointerEvent) => {
      if (captured !== ev.pointerId) return
      const x=ev.clientX-x0,z=ev.clientY-y0,len=Math.hypot(x,z)
      let travel=radius
      if(floating&&len>.001){
        // Near a screen edge, retain a usable throw in that direction.
        const ex=x>0?vw-x0:x0,ez=z>0?vh-y0:y0
        travel=Math.max(radius*.68,Math.min(radius,
         Math.abs(x)>.01?(ex-5)*len/Math.abs(x):Infinity,
         Math.abs(z)>.01?(ez-5)*len/Math.abs(z):Infinity))
      }
      this.move=axis(x/travel,z/travel)
      knob.style.transform=`translate3d(${this.move.x*radius}px,${this.move.z*radius}px,0)`
    }
    const clear = () => {
      this.move=axis(0,0)
      knob.style.transform=''
      root.style.transform=''
      root.classList.remove('pressed')
      captured=undefined
    }
    this.releases.push(clear)
    target.onpointerdown = ev => {
      ev.preventDefault()
      if(captured!==undefined)return
      const rect=root.getBoundingClientRect()
      const cx=rect.x+rect.width*.5,cy=rect.y+rect.height*.5
      radius=rect.width*(floating?LAB_STICK_TRAVEL:.34)
      x0=floating?ev.clientX:cx;y0=floating?ev.clientY:cy
      vw=window.innerWidth;vh=window.innerHeight
      captured=ev.pointerId
      target.setPointerCapture(captured)
      root.classList.add('pressed')
      if(floating)root.style.transform=`translate3d(${x0-cx}px,${y0-cy}px,0)`
      sample(ev)
    }
    target.onpointermove=sample
    target.onpointerup=target.onpointercancel=target.onlostpointercapture=ev=>{
      if(ev.pointerId===captured)clear()
    }
    target.oncontextmenu=()=>false
  }

  private bindButton(btn: HTMLButtonElement) {
    // Capture the meaning on contact. A turnover mid-drag must never convert
    // a shot into a tackle, and pointer cancellation must never fire a kick.
    let captured: number | undefined
    let action: Button | undefined
    let displayed=btn
    let x = 0, z = 0
    const setAim = (ev: PointerEvent) => {
      if (ev.pointerId !== this.aimPointer || ev.pointerId !== captured) return
      const dx = ev.clientX - x, dz = ev.clientY - z
      const show = Math.hypot(dx,dz) > 8
      this.aiming = show ? axis(dx/34,dz/34) : axis(0,0)
      btn.classList.toggle('aiming', show)
      btn.style.setProperty('--angle', Math.atan2(dz,dx)+'rad')
    }
    const clear = () => {
      if (action === 'sprint' || action === 'shield' || action === 'brake' || action === 'fine' || action === 'jockey') this.holds.delete(action)
      if (captured === this.aimPointer) {
        this.aimPointer = undefined
        this.aiming = axis(0,0)
      }
      captured = action = undefined
      displayed.classList.remove('pressed','aiming')
      displayed=btn
      this.mode = undefined
    }
    this.releases.push(clear)
    btn.onpointerdown = ev => {
      ev.preventDefault()
      if (captured !== undefined) return
      const next = btn.dataset.act as Button
      if ((next === 'pass' || next === 'shoot') && this.aimPointer !== undefined) return
      captured = ev.pointerId
      action = next
      btn.setPointerCapture(captured)
      btn.classList.add('pressed')
      if(action==='fine')this.taps.fineTap=true
      if (action === 'sprint' || action === 'shield' || action === 'brake' || action === 'fine' || action === 'jockey') this.holds.add(action)
      else if (action === 'pass' || action === 'shoot') {
        this.aimPointer = captured
        x = ev.clientX
        z = ev.clientY
      } else this.taps[action] = true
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
      if (action === 'pass' || action === 'shoot') {
        setAim(ev)
        this.taps[action] = true
        this.taps.aimX = this.aiming.x
        this.taps.aimZ = this.aiming.z
      }
      clear()
    }
    btn.onlostpointercapture = btn.onpointercancel = ev => {
      if (ev.pointerId === captured) clear()
    }
    btn.oncontextmenu = () => false
  }

  private layout(mode: Mode) {
    if (mode === this.mode) return
    this.mode = mode
    this.buttons.forEach((btn, i) => {
      if (btn.classList.contains('pressed')) return
      const action = this.joystickSprint&&layouts[mode][i]==='sprint'?null:layouts[mode][i]
      btn.hidden = !action
      if (!action) { delete btn.dataset.act; return }
      btn.dataset.act = action
      btn.querySelector('span')!.textContent = labels[action]
    })
  }

  setLabMode(mode:LabControlsMode){
    this.labMode=mode
    this.reset()
    this.layout(mode)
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
    const fine=this.holds.has('fine') || this.keys.has('KeyR') || this.keys.has('F1')
    const brake=this.holds.has('brake') || this.keys.has('KeyC')
    const shield=this.holds.has('shield') || this.keys.has('KeyF')
    if(this.joystickSprint){
      // A quick touch of the rim is still a run; hold it briefly to sprint.
      // Different enter/exit thresholds prevent rapid toggling at the edge.
      const tilt2=this.move.x*this.move.x+this.move.z*this.move.z
      const eligible=allowAutoSprint&&(this.labMode==='adaptive'||this.labMode==='finish')
      if(!eligible||brake||shield||tilt2<.86*.86){this.autoSprint=false;this.outerSteps=0}
      else if(!this.autoSprint){
        this.outerSteps=tilt2>=.94*.94&&!fine&&!this.taps.fineTap?this.outerSteps+1:0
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
    }
    this.taps = {}
    return input
  }

  reset = () => {
    this.taps = {}
    this.keys.clear()
    this.holds.clear()
    this.outerSteps=0;this.autoSprint=false;this.outerBlend=0
    this.releases.forEach(clear => clear())
  }

  dispose() {
    this.reset()
    window.removeEventListener('keydown', this.key)
    window.removeEventListener('keyup', this.key)
    window.removeEventListener('blur', this.reset)
    this.el.replaceChildren()
    this.el.classList.remove('stp-pad','has-touch')
  }
}

