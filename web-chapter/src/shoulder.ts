// Signed lateral input in the approach frame. No timer blocks locomotion.
export class Shoulder {
 side=0
 age=0
 exit=0
 cooldown=0
 x=1
 z=0
 count=0
 update(dt:number,amount:number,ux:number,uz:number,fx:number,fz:number,allowed:boolean){
  this.exit=Math.max(0,this.exit-dt)
  this.cooldown=Math.max(0,this.cooldown-dt)
  const lateral=ux*fz-uz*fx
  if(!this.side&&allowed&&!this.cooldown&&amount>=.24&&amount<=.58&&Math.abs(lateral)>.65&&ux*fx+uz*fz>-.12){
   this.x=fx;this.z=fz;this.side=Math.sign(lateral);this.age=0;this.cooldown=.42
  }
  if(!this.side)return 0
  this.age+=dt
  const rel=this.side*(ux*this.z-uz*this.x)
  if(allowed&&this.age>=.05&&this.age<=.2&&amount>.58&&rel<-.38){
   this.count++;this.exit=.14;this.side=0;return 0
  }
  if(!allowed||this.age>.2||amount>.6||amount>.15&&rel<-.25){this.side=0;return 0}
  return this.side*Math.sin(Math.PI*this.age/.2)
 }
}
