/** SI units. The lab's 3D adaptation of the historical short/medium/long reception.
 * No possession switch, velocity change, or player movement happens here. */
export type TouchSettings = { window: number; projection: number; variant: 'legacy'|'oriented' }
export const defaults: TouchSettings={window:.18,projection:1,variant:'oriented'}
export type Stick = {x:number; z:number; shield?:boolean; brake?:boolean}
export type TouchRequest = {
 stick:Stick; held:number; approach:number; pressure:number; balance:number; skill:number; weak:boolean;
 incoming:{x:number;z:number}; facing:{x:number;z:number}; opponent?:{x:number;z:number};
}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
function unit(x:number,z:number){
 const d=Math.hypot(x,z)
 return d>1e-6?{x:x/d,z:z/d}:{x:0,z:0}
}
export type ReceiveGesture='cushion'|'side'|'pull'|'forward'|'shield'
export function receiveGesture(stick:Stick,facing:{x:number;z:number}):ReceiveGesture{
 if(stick.shield&&!stick.brake)return 'shield'
 const m=Math.hypot(stick.x,stick.z)
 if(m<.08||stick.brake)return 'cushion'
 const forward=(facing.x*stick.x+facing.z*stick.z)/m
 if(forward<-.56)return 'pull'
 return Math.abs(forward)<.64?'side':'forward'
}
export function touchOutput(r:TouchRequest,t:TouchSettings){
 const {stick,incoming,facing}=r
 const gesture=receiveGesture(stick,facing)
 const m=clamp(Math.hypot(stick.x,stick.z))
 const protectedTouch=!!stick.shield&&!stick.brake
 const neutral=m<.08||!!stick.brake
 const direction=neutral?facing:unit(stick.x,stick.z)
 const speed=Math.hypot(incoming.x,incoming.z)
 const inDir=unit(incoming.x,incoming.z)
 const against=Math.max(0,-direction.x*inDir.x-direction.z*inDir.z)
 const alignment=clamp((r.approach+1)/2)
 const prep=clamp(r.held/t.window)
 const risk=clamp(.19*clamp((speed-3.5)/4)+.20*r.pressure+
   .21*(1-alignment)+.20*(1-r.balance)+.17*against+
   .10*Number(r.weak)+.18*(1-r.skill)-.22*prep)
 const zone=protectedTouch?'Protégé':neutral?'Amorti':m<.42?'Court':m<.76?'Moyen':'Projeté'
 const push=neutral?.13:m<.42?.55+1.50*m:m<.76?1.18+1.94*(m-.42):1.84+3.0*(m-.76)
 const away=r.opponent?unit(-r.opponent.x,-r.opponent.z):neutral?{x:0,z:0}:direction
 const d=protectedTouch?unit(direction.x*.43+away.x*.57,direction.z*.43+away.z*.57):direction
 const p=protectedTouch?.48:gesture==='pull'?(.78+1.6*m)*t.projection:push*t.projection
 const carry=speed*(neutral?.28:.29)*risk*(protectedTouch?.53:1)
 if(neutral&&!protectedTouch){
  // Correct preparation kills almost all residual speed. A difficult ball
  // retains part of its incoming velocity, without being moved to the feet.
  const roll=clamp(carry-.11,0,1.35)
  return {x:inDir.x*roll,z:inDir.z*roll,zone,risk,prep,gesture}
 }
 if(gesture==='side'||gesture==='pull'){
  // Keep the intended exit axis; a mistimed touch can shorten the exit or
  // add some spread, but must never reverse the requested side.
  const nx=-d.z,nz=d.x
  const spread=clamp((inDir.x*nx+inDir.z*nz)*carry,-p*.22,p*.22)
  const speed=p*(1-.18*risk)
  return {x:d.x*speed+nx*spread,z:d.z*speed+nz*spread,zone:gesture==='pull'?'Retrait':zone,risk,prep,gesture}
 }
 return {x:d.x*p*(1-.18*risk)+inDir.x*carry,z:d.z*p*(1-.18*risk)+inDir.z*carry,zone,risk,prep,gesture}
}
