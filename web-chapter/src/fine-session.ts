export const fineMoveSeconds=2.4
/** A tap leases a short moving feint. A held button can still ask for
 * stationary footwork. Keeping it held cannot renew an expired moving lease. */
export class FineSession {
 left=0
 moving=false
 private armed=0
 private observed=false
 private blocked=false
 reset(){this.left=this.armed=0;this.moving=this.observed=this.blocked=false}
 finish(held:boolean){this.left=this.armed=0;this.moving=false;this.observed=true;this.blocked=held}
 step(dt:number,{tap,held,move,interrupt}:{tap:boolean;held:boolean;move:boolean;interrupt:boolean}){
  if(interrupt){
   this.left=this.armed=0;this.moving=false;this.blocked=held
   if(tap)this.observed=true
   return false
  }
  if(!held)this.blocked=false
  if(tap){
   this.observed=true
   if(this.moving&&this.left>0){
    this.left=this.armed=0;this.moving=false;this.blocked=held
    return false
   }
   this.blocked=false
   this.left=fineMoveSeconds;this.armed=.57;this.moving=move
  }
  // Old replay streams only supply a held bit, not a rising edge.
  if(!this.observed)return held
  if(this.blocked)return false
  if(!this.moving&&move&&this.left>0&&(held||this.armed>0))this.moving=true
  if(this.moving&&this.left>0){
   if(move)this.left=Math.max(0,this.left-dt)
   else if(!held)this.left=Math.max(0,this.left-dt)
   return this.left>0||held&&!move
  }
  this.armed=Math.max(0,this.armed-dt)
  if(!held&&this.armed===0)this.left=0
  return !move&&held
 }
}
