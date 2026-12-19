/** One short, non-tackling pressing run per press, with time to recover. */
export class CityPressAssist {
 player=-1
 private held=false
 private until=0
 private readyAt=0
 update(held:boolean,carrier:number,now:number,closest:()=>number){
  const before=this.player
  if(!held||carrier<3||now>=this.until)this.player=-1
  if(held&&!this.held&&carrier>=3&&now>=this.readyAt){
   this.player=closest()
   if(this.player>=0){
    this.until=now+.9
    this.readyAt=this.until+1.35
   }
  }
  this.held=held
  return this.player!==before
 }
 reset(){this.player=-1;this.held=false;this.until=this.readyAt=0}
}
