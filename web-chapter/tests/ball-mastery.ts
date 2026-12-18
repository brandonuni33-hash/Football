import test from 'node:test'
import assert from 'node:assert/strict'
import {masteryTouch,masteryBlend,reachEnvelope,masteryApproach,type MasteryState} from '../src/ball-mastery'
const state:MasteryState={p:{x:0,z:0},ball:{x:.37,z:.05},bodyVelocity:{x:.30,z:0},intent:{x:1,z:0},input:.18,yaw:Math.PI/2,support:1,feet:[{x:0,z:.12},{x:.04,z:-.12}],bodyPace:.3}
test('loaded foot and yaw change the potential envelope; scores cannot drive the input',()=>{
 const a=reachEnvelope(state),b=reachEnvelope({...state,support:-1}),c=reachEnvelope({...state,yaw:0,bodyPace:1.2})
 assert.notEqual(a.side,b.side);assert.notEqual(a.x,c.x);assert(c.ahead>a.ahead)
})
test('fade is continuous and absent at natural running/outer joystick',()=>{
 assert.equal(masteryBlend(.71,1),0)
 assert.equal(masteryBlend(.18,1.65),0)
 assert(Math.abs(masteryBlend(.535,1)-masteryBlend(.54,1))<.002)
 assert.equal(masteryBlend(.18,.35),1)
})
test('alternative releases stay bounded and no kick emerges from a zero intent release vector',()=>{
 const d=masteryTouch('directe',state,{x:.92,z:.04},false)
 const c=masteryTouch('options',state,{x:.92,z:.04},false)
 assert(Math.hypot(d.x,d.z)<.92)
 assert(Math.hypot(c.x,c.z)<=1.55)
 assert(c.count>=0&&c.count<=5&&c.mask>=0&&c.mask<=31)
 assert.equal(masteryTouch('options',state,{x:0,z:0},false).x,0)
})
test('approach only reduces closing component and preserves a stopped player',()=>{
 const close={...state,ball:{x:.13,z:0}}
 const initial={x:.4,z:.12}
 const out=masteryApproach(close,initial,{x:0,z:0})
 assert(out.x>0&&out.x<initial.x);assert.equal(out.z,initial.z)
 assert.deepEqual(masteryApproach(close,{x:0,z:0},{x:0,z:0}),{x:0,z:0})
})
