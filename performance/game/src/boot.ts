// Local +X is the player's left. Distances use the historical field units.
export type Contact={side:number,surface:'inside'|'outside'|'laces'|'sole',age:number}
type Body={cap?:any,x:number,y:number,vx:number,vy:number}
export class Dribble {
 contact?:Contact
 private last=0
 private wait=0
 private oldSpeed=0
 private turn=0
 constructor(private dominant:number){}
 reset(){this.turn=this.last=this.wait=this.oldSpeed=0;this.contact=undefined}
 step(p:Body,b:Body,fx:number,fy:number,shield:boolean,dt:number){
  const speed=Math.hypot(p.vx,p.vy),pace=Math.min(1,speed/166)
  const x=b.x-p.x,y=b.y-p.y, lateral=x*fy-y*fx
  const gap=Math.hypot(x,y)
  const cut=(p.vy*fx-p.vx*fy)/Math.max(32,speed)
  if(Math.abs(cut)>.18)this.turn=cut
  const stop=shield||speed<12||this.oldSpeed-speed>12
  this.oldSpeed=speed
  this.wait-=dt
  if(this.contact)this.contact.age+=dt
  const urgent=stop&&this.contact?.surface!=='sole'||Math.abs(this.turn)>.22||gap<8
  if(stop&&this.contact?.surface==='sole'&&this.contact.age>.07){this.contact.age=.07;this.wait=.04}
  if(this.wait<=0||urgent&&(this.contact?.age??1)>.105){
   // A ball on the far side is cut across with the inside. On the near
   // side the outer edge carries it around the defender.
   const side=stop&&this.last?this.last:Math.abs(lateral)>5?Math.sign(lateral):Math.abs(this.turn)>.18?Math.sign(this.turn):this.last?-this.last:this.dominant
   const surface=stop?'sole':Math.abs(this.turn)>.14?this.turn*side>0?'outside':'inside':
    Math.abs(lateral)>6?'inside':'laces'
   this.contact={side,surface,age:-.05}
   this.wait=stop?.38:.31-.114*pace
   this.last=side
   this.turn=0
  }
  const c=this.contact!
  const sole=c.surface==='sole',inside=c.surface==='inside',outside=c.surface==='outside'
  const width=sole?4:inside?-3:outside?8:3
  const lead=(sole?10:inside?12:outside?13:12+7*pace*pace)*(p.cap?1.18-.31*p.cap.a.dribble+.13*p.cap.load:1)
  const dx=Math.max(42,Math.min(958,p.x+fx*lead+fy*width*c.side))-b.x
  const dy=Math.max(42,Math.min(498,p.y+fy*lead-fx*width*c.side))-b.y
  // Finite impulse over three physics ticks. Between contacts retain roll.
  const strike=Math.abs(c.age)<.023 && gap<26
  const gain=strike?(sole?.76:.59):sole?.21:.082-.034*pace
  const push=strike&&!sole?(outside?23:inside?8:15+pace*21):0
  const drive=sole?10:strike?8:4
  b.vx+=(p.vx+dx*drive+fx*push-b.vx)*gain
  b.vy+=(p.vy+dy*drive+fy*push-b.vy)*gain
  b.vx*=.993;b.vy*=.993
 }
}
