const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
/** A radial intent, never a body position or a direction filter. m has
 * already passed the thumb's configurable dead zone. */
export function movementPace(m:number,curve:number,sprintEffort:number){
 m=clamp(m)
 if(m<=.25)return -1 // exact existing micro-control tuning
 const t=m<.55?(m-.25)/.30:m<.85?(m-.55)/.30:(m-.85)/.15
 const shaped=t+(t*t*(3-2*t)-t)*clamp(curve,-.5,.75)
 const base=m<.55?.5175+(1.99-.5175)*shaped:m<.85?1.99+(3.1875-1.99)*shaped:3.1875+(3.87-3.1875)*shaped
 return base+(5.12-3.87)*clamp(sprintEffort)*clamp((m-.85)/.15)
}
export type StickMode='fixed'|'floating'|'semi'
/** Drift only while the finger actually moves beyond the usable radius.
 * Center travel budget is measured from the first touch, not its last step. */
export class MovementAnchor {
 x=0;y=0
 private baseX=0;private baseY=0;private px=0;private py=0
 begin(mode:StickMode,x:number,y:number,restX:number,restY:number){
  this.px=x;this.py=y
  this.x=this.baseX=mode==='fixed'?restX:x
  this.y=this.baseY=mode==='fixed'?restY:y
 }
 move(mode:StickMode,x:number,y:number,r:number,amplitude:number,maxX:number,maxY:number){
  const px=this.px,py=this.py
  this.px=x;this.py=y
  if(mode==='fixed'||amplitude<=0)return
  const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy)
  const margin=r*(mode==='semi'?1.13:1.04)
  if(d<=margin)return
  const away=((x-px)*dx+(y-py)*dy)/d
  if(away<=0)return
  const n=Math.min(d-margin,away*(mode==='semi'?.22:.68))
  const cx=this.x+dx/d*n,cy=this.y+dy/d*n
  const ox=cx-this.baseX,oy=cy-this.baseY,len=Math.hypot(ox,oy)
  const limit=r*amplitude*(mode==='semi'?.66:1.45),w=Math.min(1,limit/Math.max(.001,len))
  this.x=clamp(this.baseX+ox*w,10,maxX*.48)
  this.y=clamp(this.baseY+oy*w,10,maxY-10)
 }
}
