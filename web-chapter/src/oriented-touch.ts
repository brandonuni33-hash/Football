/** V5 lab calibration in SI units. Pose and Rapier own contact and motion. */
export type TouchSettings = { window:number; projection:number; variant:'legacy'|'oriented' }
export const defaults:TouchSettings={window:.18,projection:1,variant:'oriented'}
export type Stick={x:number;z:number;shield?:boolean;brake?:boolean}
export type TouchRequest={
 stick:Stick;offset:number;approach:number;pressure:number;balance:number;skill:number;weak:boolean;
 incoming:{x:number;z:number};facing:{x:number;z:number};opponent?:{x:number;z:number}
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
 const neutral=gesture==='cushion'
 const protectedTouch=gesture==='shield'
 const direction=neutral?facing:unit(stick.x,stick.z)
 const speed=Math.hypot(incoming.x,incoming.z)
 const inDir=unit(incoming.x,incoming.z)
 const alignment=clamp((r.approach+1)/2)
 // Positive offset: commanded before the first physical arrival.
 // Negative offset: the first touch was already made and the player follows late.
 const e=neutral?0:clamp((Math.abs(r.offset)-.032)/Math.max(.055,t.window-.032))
 const prep=1-e
 const qualityRisk=clamp(.19*clamp((speed-3.5)/4)+.21*r.pressure+
   .19*(1-alignment)+.20*(1-r.balance)+.08*Number(r.weak)+.18*(1-r.skill)-.19)
 const risk=clamp(qualityRisk+e*.49)
 const zone=protectedTouch?'Protégé':neutral?'Amorti':m<.42?'Court':m<.76?'Moyen':'Projeté'
 const timing=neutral?'Amorti':e<.04?'Au contact':r.offset>0?'Trop tôt':'Tardif'
 if(neutral){
  const carry=clamp(speed*.25*risk-.12,0,1.30)
  return {x:inDir.x*carry,z:inDir.z*carry,zone,risk,prep,gesture,timing}
 }
 const base=gesture==='pull'?1.02+2.35*m+.66*m*m:gesture==='side'?.75+1.94*m+.39*m*m:
  gesture==='shield'?.43:.30+1.08*m+.20*m*m
 const away=r.opponent?unit(-r.opponent.x,-r.opponent.z):direction
 const d=protectedTouch?unit(direction.x*.43+away.x*.57,direction.z*.43+away.z*.57):direction
 const delivery=base*(protectedTouch?1:t.projection)*(1+(protectedTouch?.19:.51)*e+.08*qualityRisk)
 const nx=-d.z,nz=d.x
 const spread=clamp((inDir.x*nx+inDir.z*nz)*speed*risk*.20,-delivery*.17,delivery*.17)
 return {x:d.x*delivery+nx*spread,z:d.z*delivery+nz*spread,zone:gesture==='pull'?'Retrait':zone,risk,prep,gesture,timing}
}
