import test from 'node:test'
import assert from 'node:assert/strict'
import {strideRelease} from '../src/stride-pocket'
import type {MasteryState} from '../src/ball-mastery'
const scene:MasteryState={p:{x:0,z:0},ball:{x:.36,z:.12},bodyVelocity:{x:.32,z:0},intent:{x:1,z:0},input:.18,yaw:Math.PI/2,support:1,feet:[{x:0,z:-.12},{x:.04,z:.12}],bodyPace:.32}
const straight={pace:{x:.58,z:0},side:-1,arc:0,turning:false} as const
test('a close roll gains space only at the subsequent verified release',()=>{
 const r=strideRelease(scene,straight)
 assert(r.x>straight.pace.x&&r.x<=straight.pace.x+.27);assert(r.horizon<=.275)
 assert(Math.abs(r.z)<=.105)
})
test('sharp turn and sprint-like meters are left to ordinary control',()=>{
 assert.equal(strideRelease(scene,{...straight,turning:true}).x,.58)
 assert.equal(strideRelease({...scene,input:.92},straight).x,.58)
 assert.equal(strideRelease(scene,{...straight,arc:.75}).x,.58)
})
test('a ball already further ahead is not given even more advance',()=>{
 const r=strideRelease({...scene,ball:{x:.56,z:.15}},straight)
 assert(r.x<straight.pace.x)
})
test('mirroring sign of the active foot mirrors the mild lane shift',()=>{
 const a=strideRelease({...scene,ball:{x:.36,z:0}},straight)
 const b=strideRelease({...scene,ball:{x:.36,z:0},support:-1,feet:[scene.feet[1],scene.feet[0]]},{...straight,side:1})
 assert(Math.abs(a.x-b.x)<1e-10);assert(Math.abs(a.z+b.z)<1e-10)
})
