import {test} from 'node:test'
import assert from 'node:assert/strict'
import {solveAerialContact,type AerialContactRequest} from '../src/lab-aerial'
const incoming = (kind:AerialContactRequest['kind']):AerialContactRequest => ({
 kind, ball:{x:.13,y:1.55,z:0,vx:-4,vy:-2,vz:0},
 surface:{x:0,y:1.5,z:0}, facing:{x:1,z:0},
})
test('directed header strikes instead of damping; rejects backwards aim',()=>{
 const straight=solveAerialContact(incoming('header'))
 assert.ok(straight && straight.vx>5 && straight.vy>0)
 const diagonal=solveAerialContact({...incoming('header'),aim:{x:1,z:1}})
 assert.ok(diagonal && diagonal.vz>3 && diagonal.vx>3)
 const reversed=solveAerialContact({...incoming('header'),aim:{x:-1,z:0}})
 assert.ok(reversed && reversed.vx>0)
})
test('chest, knee and head cushions each absorb pace and drop off differently',()=>{
 const options=(['chest','knee','head'] as const).map(kind=>solveAerialContact(incoming(kind)))
 for(const hit of options)assert.ok(hit && Math.hypot(hit.vx,hit.vy,hit.vz)<2 && hit.vy<0)
 assert.equal(new Set(options.map(h=>h?.vy)).size,3)
})
test('requires a reachable actual point, inbound approach and front-face access',()=>{
 const q = incoming('header')
 assert.equal(solveAerialContact({...q,surface:{...q.surface,y:1.1}}),undefined)
 assert.equal(solveAerialContact({...q,ball:{...q.ball,vx:4,vy:0}}),undefined)
 assert.equal(solveAerialContact({...q,ball:{...q.ball,x:-.12}}),undefined)
})
test('a fast ball may contact between samples, without moving position',()=>{
 const q = incoming('chest')
 q.previous = {x:.49,y:1.53,z:0}
 q.ball = {...q.ball,x:-.17,y:1.50,vx:-35}
 const frozen=JSON.stringify(q)
 const hit=solveAerialContact(q)
 assert.ok(hit && hit.fraction>.3 && hit.fraction<.6)
 assert.equal(JSON.stringify(q),frozen)
 assert.equal(solveAerialContact({...q,previous:{...q.previous,z:.4},ball:{...q.ball,z:.4}}),undefined)
})
test('relative velocity includes the player moving into a stationary ball',()=>{
 const q=incoming('header')
 q.ball={...q.ball,vx:0,vy:0}
 assert.equal(solveAerialContact(q),undefined)
 assert.ok(solveAerialContact({...q,surfaceVelocity:{x:3,y:0,z:0}}))
})
