export type DefensivePressAction='tackle'|'slide'|'none'
export class DefensivePress {
 private firstAt:number|null=null
 private consumed=false
 reset(){this.firstAt=null;this.consumed=false}
 press(nowMs:number):DefensivePressAction {
  if(!Number.isFinite(nowMs))return 'none'
  const dt=this.firstAt===null?Infinity:nowMs-this.firstAt
  if(dt<55)return 'none'
  if(dt<=245){
   if(this.consumed)return 'none'
   this.consumed=true;return 'slide'
  }
  this.firstAt=nowMs;this.consumed=false;return 'tackle'
 }
}
