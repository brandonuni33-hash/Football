export const fineMoveBeats=4
/** A tap leases a single moving phrase. Count completed landings, not frames.
 * A cadence-derived ceiling also expires the mode if the avatar runs too
 * quickly to perform micro-steps. Held stationary footwork stays independent. */
export class FineSession {
 left=0
 remaining=0
 moving=false
 private startBeat=0
 private observed=false
 private blocked=false
 private armed=0
 reset(){this.left=this.remaining=this.startBeat=this.armed=0;this.moving=this.observed=this.blocked=false}
 finish(held:boolean){this.left=this.remaining=this.armed=0;this.moving=false;this.observed=true;this.blocked=held}
 step(dt:number,{tap,held,move,interrupt,beats,rate}:{tap:boolean;held:boolean;move:boolean;interrupt:boolean;beats:number;rate:number}){
  if(interrupt){
   this.left=this.remaining=this.armed=0;this.moving=false;this.blocked=held
   if(tap)this.observed=true
   return false
  }
  if(!held)this.blocked=false
  if(tap){
   this.observed=true
   if(this.moving){this.finish(held);return false}
   this.blocked=false
   this.armed=.57
  }
  if(!this.observed)return held
  if(this.blocked)return false
  if(!this.moving&&move&&this.armed>0){
   this.moving=true;this.startBeat=beats;this.armed=0
   this.left=fineMoveBeats/Math.max(3,Math.min(4,rate))+.065
  }
  if(this.moving){
   this.left=Math.max(0,this.left-dt)
   const physical=fineMoveBeats-(beats-this.startBeat)
   const clock=this.left>0?Math.max(1,Math.ceil((this.left-.065)*rate-1e-6)):0
   this.remaining=Math.max(0,Math.min(physical,clock))
   if(this.remaining===0){this.finish(held&&move);return held&&!move}
   return true
  }
  if(!held)this.armed=Math.max(0,this.armed-dt)
  return !move&&held
 }
}
