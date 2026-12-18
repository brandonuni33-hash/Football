const clamp=(v:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const fade=(x:number)=>{const a=clamp(x);return a*a*(3-2*a)}
export const feintDefaults={feintReach:1,feintSnap:1}
type Tuning=typeof feintDefaults
export type ShoulderPose={lean:number;turn:number;drop:number;unlock:number;beat:number;reversals:number;manual?:boolean;manualAge?:number;manualSide?:1|-1}

/** Pure, analog upper-body intent. A held stick doesn't loop. A reversal
 * can interrupt the first shoulder without putting a force on the root or ball. */
export class ShoulderFeint{
 readonly pose:ShoulderPose={lean:0,turn:0,drop:0,unlock:0,beat:0,reversals:0}
 private prevX=0
 private prevZ=0
 private prevMag=0
 private announced=0
 private elapsed=20
 private drive=0
 reset(){
  this.prevX=this.prevZ=this.prevMag=this.announced=this.drive=0
  this.elapsed=20
  this.pose.manual=false;this.pose.manualAge=undefined;this.pose.manualSide=undefined
  this.pose.lean=this.pose.turn=this.pose.drop=this.pose.unlock=this.pose.beat=this.pose.reversals=0
 }
 flick(side:1|-1,speed:number){
  // Already in the player's local frame; the camera and facing can't erase the command.
  if(this.pose.manual&&this.elapsed<.070)return false
  if(side!==this.announced&&this.announced&&this.elapsed<.43)this.pose.reversals++
  this.announced=side;this.elapsed=0;this.pose.beat++;this.pose.manual=true;this.pose.manualSide=side;this.pose.manualAge=0
  this.drive=side*.92*(1-.38*fade((speed-2.65)/2.8))
  return true
 }
 step(dt:number,held:boolean,x:number,z:number,yaw:number,speed:number,t:Tuning){
  const o=this.pose
  this.elapsed+=dt
  const m=Math.min(1,Math.hypot(x,z))
  const previous=this.prevMag
  const k=Math.cos(yaw),s=Math.sin(yaw)
  const lateral=x*k-z*s
  const change=(x-this.prevX)*k-(z-this.prevZ)*s
  const different=previous>.10&&m>.10&&
    (x*this.prevX+z*this.prevZ)/(Math.max(.001,m*previous))<.82
  const sameDrive=m>.10&&Math.abs(change)>.13
  const next=Math.sign(lateral)
  if(!o.manual&&held&&m>.17&&Math.abs(lateral)>.137&&
    (previous<=.13||sameDrive||different)&&this.elapsed>.052){
   if(next!==this.announced&&this.announced&&this.elapsed<.43){
    o.reversals++
    o.unlock=.95
   }
   this.announced=next;this.elapsed=0;o.beat++
   this.drive=next*(.57+.43*fade((Math.abs(lateral)-.12)/.51))*(1-.38*fade((speed-2.65)/2.8))
  }
  if(o.manual&&this.elapsed>.30)o.manual=false
  o.manualAge=o.manual?this.elapsed:undefined
  if(!held&&!o.manual){this.drive=0;this.announced=0;this.elapsed=20;this.prevMag=this.prevX=this.prevZ=0}
  else {this.prevMag=m;this.prevX=x;this.prevZ=z}
  o.unlock*=Math.exp(-dt*12.8)
  const envelope=1-fade((this.elapsed-.049)/.152)
  // A planted sell followed by a recoil/exit, not a held shoulder tilt.
  const second=fade((this.elapsed-.105)/.053)*(1-fade((this.elapsed-.192)/.085))
  const first=(.78+.22*fade(this.elapsed/.048))*(1-fade((this.elapsed-.072)/.065))
  const target=this.drive*(o.manual?first-second*.86:envelope)*t.feintReach
  const turning=Math.sign(target)!==Math.sign(o.lean)||Math.abs(target)>Math.abs(o.lean)
  o.lean+=(target-o.lean)*(1-Math.exp(-dt*(turning?38:19)*t.feintSnap))
  o.turn+=(-o.lean*.242-o.turn)*(1-Math.exp(-dt*33*t.feintSnap))
  o.drop+=(Math.abs(o.lean)*.022-o.drop)*(1-Math.exp(-dt*24*t.feintSnap))
  return o
 }
}

/** Exact first and second accent locations in the baked Studio 05 clip.
 * Compress the authored 1.10 s to a responsive 300 ms, without root motion. */
export function studioFeintFrame(age:number){
 if(age<.108)return .40*age/.108
 if(age<.193)return .40+.35*(age-.108)/.085
 return .75+.25*clamp((age-.193)/.107)
}
