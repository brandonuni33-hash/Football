import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LocomotionEngine,locomotionDefaults as s,locomotionStep as dt,speedTarget,angleDelta} from '../src/locomotion-engine'
import {ReferenceLocomotion} from '../src/locomotion-reference'
import {movementPace} from '../src/movement-stick'
import {driveLabSteps} from '../src/lab-pacing'

const root=()=>({x:0,z:0,vx:0,vz:0,fx:1,fz:0})
const input=(deg:number,m:number)=>({x:Math.cos(deg*Math.PI/180)*m,z:Math.sin(deg*Math.PI/180)*m})
function driver(candidate:boolean){
 const p=root(),b=new LocomotionEngine(),a=new ReferenceLocomotion()
 let outer=0,effort=0
 const state=candidate?b:a
 return {p,state,tick(x:number,z:number){
  if(candidate)b.tick(p,{x,z},s)
  else {
   const raw=Math.hypot(x,z),m=Math.max(0,(raw-.06)/.94)
   outer=m>=.94?outer+1:0
   effort+=.17*((outer>=7?Math.max(.20,(m-.86)/.14):0)-effort)
   const pace=movementPace(m,.45,effort)
   a.tick(p,{x:raw?x*m/raw:0,z:raw?z*m/raw:0,sprint:outer>=7,sprintEffort:effort,movePace:pace>=0?pace:undefined,analogMovement:m>0})
  }
 }}
}
function hold(d:ReturnType<typeof driver>,angle:number,m:number,n:number){
 const i=input(angle,m)
 for(let k=0;k<n;k++)d.tick(i.x,i.z)
}
const angle=(p:ReturnType<typeof root>)=>Math.atan2(p.vz,p.vx)
const err=(p:ReturnType<typeof root>,deg:number)=>Math.abs(angleDelta(angle(p),deg*Math.PI/180))*180/Math.PI

test('arrêt et bruit sous zone morte : zéro déplacement et zéro rotation',()=>{
 const d=driver(true)
 for(let i=0;i<320;i++)hold(d,i*91.7,.054,1)
 assert.deepEqual([d.p.x,d.p.z,d.p.vx,d.p.vz],[0,0,0,0]);assert.equal(d.state.speed,0);assert.equal(d.state.yaw,Math.PI/2)
})
test('le premier tick utile répond dès 6 %, dans les quatre directions et les diagonales',()=>{
 for(let deg=0;deg<360;deg+=45){
  const d=driver(true);hold(d,deg,.066,1)
  assert.ok(d.state.speed>.021);assert.ok(err(d.p,deg)<1e-8)
 }
})
test('progression analogique monotone, sans saut aux seuils, du pas au sprint',()=>{
 const values=Array.from({length:1001},(_,i)=>speedTarget(i/1000,s))
 for(let i=1;i<values.length;i++)assert.ok(values[i]>=values[i-1]&&values[i]-values[i-1]<.011)
 assert.ok(values[250]>.6&&values[250]<.76)
 assert.ok(values[550]>2.0&&values[550]<2.3)
 assert.ok(values[850]>3.5&&values[850]<3.9)
 assert.equal(values[1000],s.maxSpeed)
 const d=driver(true);for(let n=0;n<100;n++)hold(d,0,n/99,1)
 assert.ok(d.state.speed>4.5); assert.equal(d.state.phase,'Sprint')
})
test('relâchement à haute vitesse : freinage monotone, puis zéro dérive et redémarrage',()=>{
 const d=driver(true);hold(d,0,1,55)
 const begin=d.p.x
 let previous=d.state.speed,n=0
 for(;n<45&&d.state.speed>0;n++){
  hold(d,0,0,1);assert.ok(d.state.speed<=previous);previous=d.state.speed
 }
 assert.equal(d.state.speed,0);assert.ok(n*dt<=.34);assert.ok(d.p.x-begin<.84)
 const stopped={...d.p};hold(d,0,0,45)
 assert.deepEqual(d.p,stopped);hold(d,-90,.20,1);assert.ok(d.p.vz<0)
})
test('virages 15°, 30°, 45°, 60°, 90°, 135°, 180°, à trois allures et dans les deux sens',()=>{
 for(const pace of [.18,.55,1])for(const offset of [15,30,45,60,90,135,180])for(const sign of [-1,1]){
  const d=driver(true);hold(d,0,pace,58);const max=d.state.speed
  for(let n=0;n<56;n++){
   hold(d,offset*sign,pace,1)
   assert.ok(d.state.speed<=max+.001)
   assert.ok(Math.abs(d.state.angularSpeed)<=s.rotation*10.8+.001)
  }
  assert.ok(err(d.p,offset*sign)<1.2,`${pace}/${offset*sign}: ${err(d.p,offset*sign)}`)
  assert.ok(d.state.speed>max*.90)
 }
})
test('décélération contextuelle : conserver un petit arc, ralentir nettement au demi-tour rapide',()=>{
 function cut(offset:number){
  const d=driver(true);hold(d,0,1,60);let min=Infinity
  for(let n=0;n<26;n++){hold(d,offset,1,1);min=Math.min(min,d.state.speed)}
  return min
 }
 assert.ok(cut(15)>4.8);assert.ok(cut(90)<4.4);assert.ok(cut(180)<.32)
})
test('cercle continu et alternance latérale : yaw court, pas de saut de géométrie',()=>{
 const d=driver(true),pts=new Set<number>();let yaw=Math.atan2(d.p.fx,d.p.fz)
 for(let n=0;n<660;n++){
  hold(d,n<480?n*1.5:n%20<10?-90:90,.38,1)
  const next=Math.atan2(d.p.fx,d.p.fz)
  assert.ok(Math.abs(angleDelta(next,yaw))<.182);yaw=next;pts.add(Math.round(next*5))
  assert.ok(Number.isFinite(d.p.x+d.p.z+d.p.vx+d.p.vz))
 }
 assert.ok(pts.size>25);assert.ok(d.state.speed>.1)
})
test('garder le terrain et repartir du mur sans coller',()=>{
 const d=driver(true);d.p.x=15.54;d.p.z=7.70
 hold(d,45,1,30);assert.equal(d.p.x,15.55);assert.equal(d.p.z,7.72)
 hold(d,225,1,1);assert.ok(d.p.x<15.55&&d.p.z<7.72)
})
test('30, 60 et 120 FPS : les mêmes entrées donnent les mêmes positions au tick près',()=>{
 function run(hz:number){
  const d=driver(true);let n=0,remain=0
  for(let f=0;f<hz*5;f++){
   remain=driveLabSteps(remain+1/hz,dt,()=>{const t=n++;return input(t<90?0:t<185?135:t*1.72,t<250?.62:0)},i=>d.tick(i.x,i.z))
  }
  assert.equal(n,300);return d.p
 }
 assert.deepEqual(run(30),run(60));assert.deepEqual(run(120),run(60))
})
test('la référence exposée rend mesurable la double zone morte sans mélanger avec le nouveau profil',()=>{
 const a=driver(false),b=driver(true)
 for(const d of [a,b])hold(d,90,.075,20)
 assert.equal(a.state.speed,0);assert.ok(b.state.speed>.04)
})
for(const candidate of [false,true]){
 const d=driver(candidate),comparison={profile:candidate?'B':'A',course:{},angle90:{},angle180:{}}
 const pace:Record<string,number>={}
 for(const m of [.075,.25,.55,.72,.85,1]){
  const fresh=driver(candidate);hold(fresh,0,m,64);pace[String(m)]=+fresh.state.speed.toFixed(3)
 }
 comparison.course=pace
 hold(d,0,1,60)
 for(const deg of [90,180]){
  const cut=driver(candidate);hold(cut,0,1,60)
  let min=Infinity,reach=0
  for(let n=1;n<80;n++){
   hold(cut,deg,1,1);if(n<=36)min=Math.min(min,cut.state.speed)
   if(!reach&&err(cut.p,deg)<10&&cut.state.speed>.5)reach=n
  }
  if(deg===90)comparison.angle90={min:+min.toFixed(2),alignMs:Math.round(reach*dt*1000)}
  else comparison.angle180={min:+min.toFixed(2),alignMs:Math.round(reach*dt*1000)}
 }
 console.log(JSON.stringify(comparison))
}
