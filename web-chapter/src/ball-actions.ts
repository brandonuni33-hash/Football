import type {Side,Surface} from './contact-target'
export type GripActor={x:number;z:number;vx:number;vz:number;fx:number;fz:number}
export type GripBall={x:number;y:number;z:number;vx:number;vy:number;vz:number}
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const ease=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
export function gripStrength(stick:number){
 return stick<=.10?0:ease((stick-.10)/.06)*(1-ease((stick-.23)/.33))
}
/** Legacy comparison only: soft proximity impulse towards the strong boot, not a weld.
 * High stick, sprint, air, away/fast ball and F1 are entirely free. */
export function strongFootGrip(p:GripActor,b:GripBall,side:Side,stick:number,dt:number){
 const strength=gripStrength(stick)
 if(strength<=0||b.y>.185||Math.abs(b.vy)>.58)return
 const dx=b.x-p.x,dz=b.z-p.z,forward=dx*p.fx+dz*p.fz,lateral=dx*p.fz-dz*p.fx
 if(forward<-.02||Math.hypot(dx,dz)>.58||lateral*side<-.23)return
 const vx=b.vx-p.vx,vz=b.vz-p.vz
 if(Math.hypot(vx,vz)>2.35)return
 const target=.29+.13*(1-strength),offset=side*(.14+.025*strength)
 const ex=p.fx*target+p.fz*offset-dx,ez=p.fz*target-p.fx*offset-dz
 const ax=ex*25-vx*7.9,az=ez*25-vz*7.9
 const bound=Math.min(1,7.9/Math.max(.0001,Math.hypot(ax,az)))*dt*strength
 return {dvx:ax*bound,dvz:az*bound,strength}
}

export type StrikeStyle='laces'|'ground'|'curl'|'curl-ground'|'outside'|'outside-ground'|'pass'|'pass-outside'|'cross'
export const strikeLabels:Record<StrikeStyle,string>={
 laces:'Frappe',ground:'Tir ras de terre',curl:'Tir enroulé','curl-ground':'Enroulé au sol',
 cross:'Centre',outside:'Tir extérieur','outside-ground':'Extérieur au sol',pass:'Passe','pass-outside':'Passe extérieur',
}
export function shotProfile(style:StrikeStyle):{surface:Surface;pace:number;lift:number;spin:number}{
 switch(style){
 case 'cross':return {surface:'inside',pace:8.8,lift:5.1,spin:2.1}
 case 'pass':return {surface:'inside',pace:6.7,lift:.065,spin:0}
 case 'pass-outside':return {surface:'outside',pace:6.9,lift:.09,spin:-2.7}
 case 'ground':return {surface:'laces',pace:12.9,lift:.055,spin:0}
 case 'curl':return {surface:'inside',pace:11.6,lift:3.60,spin:5.7}
 case 'curl-ground':return {surface:'inside',pace:11.25,lift:.065,spin:4.7}
 case 'outside':return {surface:'outside',pace:12.5,lift:2.9,spin:-5.5}
 case 'outside-ground':return {surface:'outside',pace:12.35,lift:.075,spin:-4.7}
 default:return {surface:'laces',pace:13.6,lift:3.25,spin:0}
 }
}
export function strikeVelocity(style:StrikeStyle,x:number,z:number,side:Side,run:number){
 const p=shotProfile(style),d=Math.max(.001,Math.hypot(x,z))
 const pace=p.pace+clamp(run,0,4)*.36
 return {x:x/d*pace,y:p.lift,z:z/d*pace,spin:p.spin*(-side)}
}
export function curveImpulse(spin:number,vx:number,vz:number,ground:boolean,dt:number){
 const len=Math.hypot(vx,vz)
 const force=spin*Math.min(len,14)*(ground?.029:.055)*dt
 return {dx:-vz/Math.max(.01,len)*force,dz:vx/Math.max(.01,len)*force,spin:spin*Math.exp(-(ground?2.45:1.04)*dt)}
}

/** Pace and direction of a verified touch only. Never called between contacts. */
export function shortCarryExit(a:{dirX:number;dirZ:number;dx:number;dz:number;playerSpeed:number;desiredSpeed:number;
 assist:number;laneSide?:Side;strongSide:Side;lateral:number;rightX:number;rightZ:number;power:number;distance:number}){
 const gap=Math.max(.001,Math.hypot(a.dx,a.dz)),rx=a.dx/gap,rz=a.dz/gap
 const steer=(1-a.assist)*.29
 const speed=Math.max(a.playerSpeed,Math.min(a.desiredSpeed,a.playerSpeed+.27))
 const clearance=Math.max(0,Math.min(.11,(.38-gap)*.6))
 const pace=Math.max(.24,(speed*(.61+steer)+.27+steer+clearance)*a.power*Math.min(1.22,Math.max(.78,a.distance)))
 // Strong-side preference is only an aiming hint on straight touches.
 const answer=Math.abs(a.dirX*a.rightX+a.dirZ*a.rightZ)<.30
 const lane=a.laneSide?
  clamp((a.laneSide*.202-a.lateral)*2.65,-.35,.35):
  answer?clamp((a.strongSide*.128-a.lateral)*1.10,-.14,.14)*a.assist:0
 let x=a.dirX+a.rightX*lane,z=a.dirZ+a.rightZ*lane
 // Remove only the component that would send the ball back at the player's body.
 // For a right-angle cut the tangent stays intact.
 const inward=Math.min(0,x*rx+z*rz)
 x-=rx*inward;z-=rz*inward
 const size=Math.hypot(x,z)
 return size<.001?{x:0,z:0}:{x:x/size*pace,z:z/size*pace}
}
