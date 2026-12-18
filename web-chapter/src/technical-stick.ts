/** DOM-free arbitration. Mutates scalar fields; no object per touchmove. */
export class TechnicalStick {
 phase:'idle'|'pending'|'fine'|'direction'='idle'
 private started=0;private lastAt=-Infinity;private lastSector=-1;private sector=-1
 private permission=false;private feintPermission=false;private armed=true
 private lateralArmed=true;private lateralSince=-1
 feint:0|1|-1=0
 x=0;z=0;intentX=0;intentZ=0
 fineTap=false;fineRelease=false;gesture=0;combo=0;invalid=0
 down(now:number,eligible:boolean,central=true,feintEligible=eligible){
  if(this.phase!=='idle')return
  this.started=now;this.permission=eligible;this.feintPermission=feintEligible
  this.phase=central?'pending':'direction';this.armed=true;this.sector=-1
  this.lateralArmed=true;this.lateralSince=-1
 }
 move(now:number,x:number,z:number){
  if(this.phase==='idle')return
  this.x=x;this.z=z
  const d2=x*x+z*z
  if(d2<.17*.17){this.lateralArmed=true;this.lateralSince=-1}
  else if(this.lateralArmed){
   if(this.lateralSince<0)this.lateralSince=now
   if(this.feintPermission&&Math.abs(x)>=.30&&Math.abs(x)>=Math.abs(z)*1.12&&now-this.lateralSince<=155){
    this.feint=x>0?1:-1;this.lateralArmed=false
    if(this.phase==='fine')this.fineRelease=true
    this.fineTap=false;this.phase='direction'
   }
  }
  if(d2>=.52*.52){
   if(this.phase!=='direction'){
    if(this.phase==='fine')this.fineRelease=true
    this.phase='direction'
   }
   if(!this.permission)return
   const sector=(Math.round(Math.atan2(z,x)*4/Math.PI)+8)%8
   const steps=Math.min((sector-this.sector+8)%8,(this.sector-sector+8)%8)
   // Crossing a neighbouring 45° sector is not a second move on its own.
   if(this.armed||steps>=2&&now-this.lastAt>=45){
    const sameChain=now-this.lastAt<=280&&this.lastSector>=0
    this.combo=sameChain?this.lastSector*8+sector+1:0
    this.lastAt=now;this.lastSector=this.sector=sector
    this.intentX=x;this.intentZ=z;this.gesture=sector+1;this.armed=false
   }
  }else if(d2<.28*.28){this.armed=true}
 }
 update(now:number,eligible:boolean,feintEligible=eligible){
  if(!feintEligible){this.feintPermission=false;this.feint=0}
  if(this.phase!=='idle'&&!eligible&&this.permission){
   this.permission=false
   if(this.phase==='fine')this.fineRelease=true
   this.fineTap=false;this.combo=this.gesture=0
   this.phase='direction';this.invalid++
  }
  if(this.phase==='pending'&&this.permission&&now-this.started>=65&&this.x*this.x+this.z*this.z<.27*.27){
   this.phase='fine';this.fineTap=true
  }
  return this.phase==='fine'&&this.permission
 }
 up(cancel=false){
  if(this.phase==='fine')this.fineRelease=true
  if(cancel){this.feint=this.gesture=this.combo=0;this.lastAt=-Infinity;this.lastSector=-1}
  // A down/up entirely between fixed ticks must not open a stale Fine phrase.
  this.fineTap=false;this.phase='idle';this.permission=false;this.feintPermission=false
  this.x=this.z=0;this.armed=true;this.sector=-1
 }
 clearEdges(){this.fineTap=this.fineRelease=false;this.feint=this.gesture=this.combo=0}
 reset(){this.up(true);this.clearEdges()}
}
