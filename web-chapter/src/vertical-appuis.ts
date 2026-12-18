import type {Side} from './contact-target'

export const verticalDefaults={appuiDead:.10,appuiFull:.35,appuiEnd:.60,appuiLift:.047}
export type VerticalTuning=typeof verticalDefaults
type Foot={x:number;y:number;z:number;yaw:number;planted:boolean}
type Position={x:number;y:number;z:number}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const ease=(t:number)=>{const a=clamp(t);return a*a*(3-2*a)}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const angle=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const floor=.081

export function appuiIntent(m:number,s:VerticalTuning,baseSpeed:number){
 const dead=s.appuiDead, full=Math.max(dead+.035,s.appuiFull),end=Math.max(full+.05,s.appuiEnd)
 const move=clamp((m-dead)/Math.max(.05,full-dead))
 const mix=1-ease((m-full)/(end-full))
 const walking=move*.57
 return {mix,speed:m<=dead?0:lerp(baseSpeed,walking,mix)}
}
export type VerticalFrame={
 weight:number; phase:number; beats:number; swing:Side; load:number
 feet:[Foot,Foot]
}
const foot=():Foot=>({x:0,y:floor,z:0,yaw:0,planted:true})
/** One continuous beat at a time. An ankle's ground endpoints belong to the
 * pitch, not the pelvis. The moving root cannot drag the loaded boot. */
export class VerticalAppuis {
 readonly pose:VerticalFrame={weight:0,phase:0,beats:0,swing:1,load:0,feet:[foot(),foot()]}
 private anchors:[Foot,Foot]=[foot(),foot()]
 private startX=0
 private startZ=0
 private endX=0
 private endZ=0
 private newBeat=true
 private wasVisible=false
 private strideBend=0
 private clearance=0
 private startYaw=0
 private endYaw=0
 reset(){this.pose.weight=this.pose.phase=this.pose.beats=this.pose.load=0;this.pose.swing=1;this.newBeat=true;this.wasVisible=false;this.strideBend=0;this.clearance=0}
 // Restart only at the entrance to a distinct timed phrase, never when
 // changing direction inside it. Recapture the current soles, not idle feet.
 beginPhrase(){this.pose.phase=0;this.newBeat=true;this.wasVisible=false}
 sample(dt:number,amount:number,brace:boolean,x:number,z:number,vx:number,vz:number,yaw:number,feet:readonly Position[],cadence:number,lift:number,release=0,turnAware=false,headingRate=0,stanceGuard=false,pivotFeet=false,wantedYaw=yaw,stepRate?:number,spread=0,firstSupport?:Side,entryStride=false){
  const o=this.pose
  const speedNow=Math.hypot(vx,vz)
  const engage=clamp(amount)*(entryStride?1-.53*ease((speedNow-.78)/1.44):1-ease((speedNow-.69)/.76))
  const previous=o.weight
  o.weight=lerp(o.weight,engage,1-Math.exp(-dt*(engage>o.weight?21:15)))
  if(engage===0&&o.weight<.012)o.weight=0
  if(brace){
   // A fast incoming ball requires both soles low; retain the world anchors.
   // Physics neither receives a scripted kick nor loses its planted collider.
   if(!this.wasVisible)this.capture(feet,yaw)
   for(let i=0;i<2;i++)Object.assign(o.feet[i],this.anchors[i],{y:floor,planted:true})
   o.load*=Math.exp(-dt*20)
   this.newBeat=true
   return o.weight>.015?o:undefined
  }
  if(o.weight<.025){
   this.wasVisible=false
   this.newBeat=true
  }else if(!this.wasVisible){
   if(firstSupport)o.swing=firstSupport===1?-1:1
   this.capture(feet,yaw)
   // Continue the clock; source the feet from the live animation when
   // blending back in instead of snapping to an idle start pose.
   this.wasVisible=true
   this.newBeat=true
  }
  const turnDemand=pivotFeet?angle(wantedYaw,yaw):0
  const pivotRush=pivotFeet?ease((Math.abs(turnDemand)-.23)/.83)*(1-ease((Math.hypot(vx,vz)-.48)/.7)):0
  const rate=stepRate!==undefined?clamp(stepRate,3,4):clamp(4.85*cadence,3.8,5.75)*(1+pivotRush*.19)
  // Reversal shortens the last part of the current landing, not its lift.
  // Never teleport the phase, drag the support boot or skip the landing.
  const unstick=1+.64*clamp(release)*ease((o.phase-.37)/.34)
  const i=o.swing===1?0:1, j=1-i
  const a=this.anchors[i],b=this.anchors[j],sw=o.feet[i],st=o.feet[j]
  if(this.newBeat&&o.weight>=.025){
   this.startX=a.x;this.startZ=a.z
   this.startYaw=this.endYaw=a.yaw
   const speed=Math.hypot(vx,vz)
   const seconds=1/rate
   const side=o.swing
   // A stationary foot comes back to the exact same ground mark. With
   // input, take only the travel needed for the slowly advancing pelvis.
   const width=.106+spread
   let dx=0,dz=0
   this.strideBend=0;this.clearance=0
   if(turnAware){
    // Solve the landing ahead of the ongoing pelvis turn, not in the old
    // facing direction. A crossed stance is repaired by the airborne foot,
    // also when the thumb returns to neutral immediately after a turn.
    const rateLead=clamp(headingRate*seconds*.70,-.53,.53)
    const lead=pivotFeet?clamp(rateLead*.55+turnDemand*.54,-.74,.74):rateLead
    const forward=yaw+lead
    const c=Math.cos(forward),s=Math.sin(forward)
    const wide=width+(stanceGuard?.017:0)+.021*ease((Math.abs(headingRate)-.48)/3.2)
    const fx=x+vx*seconds*.56,fz=z+vz*seconds*.56
    const oldLat=((a.x-x)*c-(a.z-z)*s)*side
    const oldFore=(a.x-x)*s+(a.z-z)*c
    const stanceTooNarrow=oldLat<.074+spread*.70||oldLat>.188+spread||Math.abs(oldFore)>.128
    const needsTurn=pivotFeet&&Math.abs(angle(forward+side*.065,a.yaw))>.16
    if(speed>.035||stanceTooNarrow||Math.abs(headingRate)>.63||needsTurn){
     let tx=fx+c*side*wide,tz=fz-s*side*wide
     const split=((tx-b.x)*c-(tz-b.z)*s)*side
     const separation=clamp((stanceGuard?.165:.142)-split,0,.108)
     tx+=c*side*separation;tz-=s*side*separation
     dx=tx-a.x;dz=tz-a.z
     const max=stanceTooNarrow?(entryStride?.41:.27):.038+Math.min(entryStride?.34:.185,speed*seconds*2.15)+.04*Math.abs(lead)
     const limit=Math.min(1,max/Math.max(.001,Math.hypot(dx,dz)))
     dx*=limit;dz*=limit
     this.strideBend=stanceTooNarrow?.019:Math.min(.015,.033*Math.abs(lead))
    }
    if(speed>.04||stanceTooNarrow||Math.abs(headingRate)>.52||needsTurn){
     const turn=angle(forward+side*.065,a.yaw)
     if(pivotFeet)this.endYaw=this.startYaw+clamp(turn,-1.23,1.23)
     else a.yaw+=clamp(turn,-.74,.74)
    }
   }else if(speed>.036){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const gz=z+vz*seconds*.70-s*side*width
    const gx=x+vx*seconds*.70+c*side*width
    dx=gx-a.x;dz=gz-a.z
    const max=.038+Math.min(.185,speed*seconds*2.15)
    const bounded=Math.min(1,max/Math.max(.001,Math.hypot(dx,dz)))
    dx*=bounded;dz*=bounded
   }
   this.endX=a.x+dx;this.endZ=a.z+dz
   if(!turnAware&&speed>.04)a.yaw+=clamp(angle(yaw+side*.065,a.yaw),-.52,.52)
   this.newBeat=false
  }
  const move=turnAware?ease((Math.hypot(vx,vz)-.055)/.32):0
  const swingTime=clamp(o.phase/(.69+.080*move))
  const height=Math.pow(Math.sin(Math.PI*swingTime),1.45)
  // Advance horizontally only while airborne, mainly near mid-swing.
  const forward=ease((swingTime-.20)/.64)
  sw.x=lerp(this.startX,this.endX,forward);sw.z=lerp(this.startZ,this.endZ,forward)
  if(turnAware&&this.strideBend>0){
   const bend=this.strideBend*height*o.swing
   sw.x+=Math.cos(sw.yaw)*bend;sw.z-=Math.sin(sw.yaw)*bend
  }
  if(stanceGuard&&o.weight>.10){
   // Correct only the lifting shoe while its lateral plan is stale (e.g.
   // an opposite stick nudge halfway through the step). The support never
   // slides. Keep the final corrected spot when putting the shoe down.
   const c=Math.cos(yaw),s=Math.sin(yaw)
   const gap=((sw.x-b.x)*c-(sw.z-b.z)*s)*o.swing
   if(o.phase<.70){
    const target=clamp(.125-gap,0,.059)*ease(swingTime/.26)
    this.clearance=lerp(this.clearance,target,1-Math.exp(-dt*30))
   }
   sw.x+=c*this.clearance*o.swing;sw.z-=s*this.clearance*o.swing
  }
  sw.y=floor+height*(lift+.021*move)
  sw.yaw=pivotFeet?lerp(this.startYaw,this.endYaw,ease((swingTime-.13)/.72)):a.yaw;sw.planted=swingTime>=1
  st.x=b.x;st.z=b.z;st.y=floor;st.yaw=b.yaw;st.planted=true
  o.load=lerp(o.load,-o.swing*(.42+.58*height)*o.weight,1-Math.exp(-dt*22))
  if(engage>.004||o.weight>.025||previous>.025){
   o.phase+=dt*rate*unstick
   if(o.phase>=1){
    if(this.wasVisible){a.x=stanceGuard?sw.x:this.endX;a.z=stanceGuard?sw.z:this.endZ;if(pivotFeet)a.yaw=this.endYaw}
    if(o.weight>.5||entryStride&&o.weight>.29)o.beats++
    o.phase-=1
    o.swing=o.swing===1?-1:1
    this.newBeat=true
   }
  }
  return o.weight>.015?o:undefined
 }
 private capture(feet:readonly Position[],yaw:number){
  for(let i=0;i<2;i++){
   const a=this.anchors[i]
   a.x=feet[i].x;a.z=feet[i].z;a.yaw=yaw+(i===0?1:-1)*.055
  }
 }
}
