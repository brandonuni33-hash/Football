import {BALL_RADIUS as r} from './contact-target'
export type EndLine={kind:'goal'|'touch'|'corner'|'clearance',team:number,x:number,z:number}
type Position={x:number,y:number,z:number}
/** The whole ball must cross a line. At a corner, the first plane wins. */
export function crossedLine(a:Position,b:Position,last:number):EndLine|undefined{
 const sx=Math.sign(b.x),sz=Math.sign(b.z)
 const tx=Math.abs(b.x)>=16+r?(sx*(16+r)-a.x)/(b.x-a.x):Infinity
 const tz=Math.abs(b.z)>=8.1+r?(sz*(8.1+r)-a.z)/(b.z-a.z):Infinity
 if(!Number.isFinite(Math.min(tx,tz)))return
 if(tz<tx)return {kind:'touch',team:1-last,x:Math.max(-15,Math.min(15,a.x+tz*(b.x-a.x))),z:sz*7.45}
 const z=a.z+tx*(b.z-a.z),height=a.y+tx*(b.y-a.y)
 const attack=sx===1?0:1
 if(Math.abs(z)+r<=2.23&&height+r<=2&&height>0)return {kind:'goal',team:attack,x:0,z:0}
 return last===attack?{kind:'clearance',team:1-attack,x:sx*13.8,z:0}:
  {kind:'corner',team:attack,x:sx*15.05,z:Math.sign(z||1)*7.42}
}
