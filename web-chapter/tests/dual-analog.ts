import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TechnicalStick} from '../src/technical-stick'
import {MovementAnchor,movementPace} from '../src/movement-stick'
import {DefensivePress} from '../src/defensive-press'
import {LabDefense} from '../src/lab-defense'
import {makeFootballPaceProfile} from '../src/lab-physical-profile'

test('centre, early flick, no rearm within one touch and clean release',()=>{
 const t=new TechnicalStick()
 t.down(10,true)
 assert.equal(t.update(74,true),false)
 assert.equal(t.update(75,true),true)
 assert.equal(t.fineTap,true)
 t.clearEdges();t.move(102,.08,.08)
 assert.equal(t.phase,'fine')
 t.move(115,.78,0)
 assert.equal(t.fineRelease,true);assert.equal(t.gesture,1)
 t.clearEdges();t.move(130,.76,.16)
 assert.equal(t.gesture,0)
 t.move(140,0,0)
 assert.equal(t.update(250,true),false)
 t.move(262,0,-.8)
 assert.equal(t.gesture,7);assert(t.combo>0)
 t.up(true);assert.equal(t.gesture,0)
 t.down(300,true);t.move(320,-.8,0)
 assert.equal(t.update(420,true),false)
 t.up();assert.equal(t.gesture,5)
})
test('turnover consumes Fine and no old gesture is reclassified',()=>{
 const t=new TechnicalStick()
 t.down(10,true);assert(t.update(90,true));t.clearEdges()
 assert(!t.update(94,false));assert(t.fineRelease)
 t.move(99,.8,0);assert.equal(t.gesture,0)
 t.update(105,true);t.move(180,0,.8);assert.equal(t.gesture,0)
})
test('semi anchor is fixed during normal precision, limited and directionally reactive beyond rim',()=>{
 const a=new MovementAnchor()
 a.begin('semi',120,90,100,100)
 a.move('semi',152,103,50,.7,740,440)
 assert.deepEqual([a.x,a.y],[120,90])
 a.move('semi',202,90,50,.7,740,440)
 assert(a.x>120&&a.x<143.11)
 const x=a.x;a.move('semi',202,90,50,.7,740,440);assert.equal(a.x,x)
 a.move('semi',280,90,50,.7,740,440);assert(a.x<=143.101)
 a.begin('fixed',130,88,100,100);assert.deepEqual([a.x,a.y],[100,100])
 a.move('fixed',230,88,50,1,740,440);assert.equal(a.x,100)
})
test('speed curve is monotone and sprint less than 5.5 without changing the close zone',()=>{
 assert.equal(movementPace(.249,.45,1),-1)
 for(const shape of [-.5,0,.75]){
  let last=0
  for(let i=251;i<=1000;i++){
   const result=movementPace(i/1000,shape,.65)
   assert(result>=last);last=result
  }
  for(const k of [.55,.85])assert(Math.abs(movementPace(k-1e-5,shape,1)-movementPace(k+1e-5,shape,1))<.001)
 }
 assert.equal(movementPace(1,.45,1),5.12)
 const fast=makeFootballPaceProfile({vitesse:85,acceleration:25,dribble:70,controle:90,endurance:99})
 assert(fast.speedFactor>1&&fast.accelerationFactor<1&&fast.controle===.9&&fast.enduranceFactor>1)
})
test('first tackle immediate; double upgrades only while stand contact remains unused',()=>{
 const d=new DefensivePress()
 assert.equal(d.press(100),'tackle');assert.equal(d.press(130),'none')
 assert.equal(d.press(205),'slide');assert.equal(d.press(240),'none');assert.equal(d.press(348),'tackle')
 const a=new LabDefense(),p={x:0,z:0,vx:0,vz:0,fx:1,fz:0},b={x:.4,y:.1,z:0,vx:0,vy:0,vz:0}
 const start=()=>a.sample(1/60,{x:1,z:0,tackle:'stand'},p,b)
 assert.equal(start().action,'stand')
 assert.equal(a.sample(.083,{x:1,z:0,tackle:'slide',upgradeStand:true},p,b).action,'slide')
 a.reset();start()
 const active=a.sample(.08,{x:1,z:0},p,b)
 assert(active.contact);a.acknowledgeContact()
 assert.equal(a.sample(.03,{x:1,z:0,tackle:'slide',upgradeStand:true},p,b).action,'stand')
})
test('a short lateral flick emits one directional feint, separate from Fine',()=>{
 const t=new TechnicalStick()
 t.down(10,true)
 t.move(34,.32,.035); t.up()
 assert.equal(t.feint,1); assert.equal(t.fineTap,false)
 t.clearEdges(); t.down(48,true)
 t.move(60,-.33,0); assert.equal(t.feint,-1);t.clearEdges()
 t.move(85,-.59,.08);assert.equal(t.feint,0)
 t.move(102,0,0);t.move(123,.35,0);assert.equal(t.feint,1)
 t.reset();t.down(160,true);t.move(172,.20,.01);t.move(335,.35,.01);assert.equal(t.feint,0)
 t.reset();t.down(345,true);t.move(362,.15,-.72);assert.equal(t.feint,0)
 t.reset();t.down(400,true);assert(t.update(466,true));assert.equal(t.feint,0)
 t.move(491,-.4,0);assert(t.fineRelease);assert.equal(t.feint,-1)
 t.update(493,false);assert.equal(t.feint,0,'losing the ball drops an unconsumed technical command')
})
test('inside and outside always follow the chosen foot and intended exit',async()=>{
 const {directedBootSurface}=await import('../src/contact-target')
 assert.equal(directedBootSurface(1,-.60),'inside')
 assert.equal(directedBootSurface(1,.60),'outside')
 assert.equal(directedBootSurface(-1,.60),'inside')
 assert.equal(directedBootSurface(-1,-.60),'outside')
 assert.equal(directedBootSurface(1,.11),undefined)
})
