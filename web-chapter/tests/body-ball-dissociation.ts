import test from 'node:test'
import assert from 'node:assert/strict'
import {BodyBallDissociation,bodyBallDefaults as s} from '../src/body-ball-dissociation'
const t=1/60

test('F1 gates intention on the same physics tick; only a verified first touch consumes release',()=>{
 const state=new BodyBallDissociation()
 const frame=(fine:boolean)=>state.step(t,fine,1,0,.7,1.8,0,Math.PI/2,s)
 assert(frame(true).held)
 assert(state.began)
 assert.equal(state.restart,0)
 frame(false)
 assert(!state.held&&state.justReleased&&state.restart>.3)
 frame(false)
 assert(state.restart>0&&!state.justReleased)
 state.landedTouch()
 assert.equal(state.restart,0)
 for(let i=0;i<30;i++){frame(true);assert.equal(state.restart,0);frame(false);assert(state.restart>.2)}
})
test('Steering bites on both sides, with the shoulders following in counterrotation',()=>{
 const state=new BodyBallDissociation()
 for(let i=0;i<16;i++)state.step(t,true,.62,.78,.62,1.55,0,Math.PI/2,s)
 assert(state.pose.hip<0&&state.pose.shoulders>0)
 const old=state.pose.shoulders
 state.step(t,true,.62,-.78,.62,1.55,0,Math.PI/2,s)
 assert(state.pose.shoulders>0&&state.pose.shoulders<old)
 for(let i=0;i<15;i++)state.step(t,true,.62,-.78,.62,1.55,0,Math.PI/2,s)
 assert(state.pose.hip>0&&state.pose.shoulders<0)
})
test('Shortening fades with measured sprint pace and no hard change to the pose',()=>{
 const model=(vx:number)=>{
  const state=new BodyBallDissociation()
  for(let i=0;i<36;i++)state.step(t,true,1,0,1,vx,0,Math.PI/2,s)
  return state
 }
 const low=model(.8),high=model(5.5)
 assert(low.stride<high.stride&&low.cadence>high.cadence&&low.pace<high.pace)
 const previous=low.pose.weight
 low.step(t,false,1,0,.65,.8,0,Math.PI/2,s)
 assert(low.pose.weight>0&&low.pose.weight<previous)
})
