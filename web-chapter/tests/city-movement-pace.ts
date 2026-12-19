import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cityMovementPace,movementPace} from '../src/movement-stick'

test('City preserves the non-sprint curve above the precision range',()=>{
 for(const curve of [-.5,0,.45,.75])for(let i=251;i<=1000;i++){
  const m=i/1000
  assert.equal(cityMovementPace(m,curve,false),movementPace(m,curve,0))
  if(m<=.8)assert.equal(cityMovementPace(m,curve,true),movementPace(m,curve,0))
 }
})
test('City has a monotonic upper range and its seam matches velocity and slope',()=>{
 for(const curve of [-.5,0,.45,.75]){
  let v=cityMovementPace(.8,curve,true)
  for(let i=801;i<=1000;i++){
   const next=cityMovementPace(i/1000,curve,true)
   assert(next>v)
   assert(next-v<.017)
   v=next
  }
  assert.equal(v,5.12)
  const left=(cityMovementPace(.8,curve,true)-cityMovementPace(.79999,curve,true))/.00001
  const right=(cityMovementPace(.80001,curve,true)-cityMovementPace(.8,curve,true))/.00001
  assert(Math.abs(left-right)<.01)
 }
})
test('More travel before the edge produces speed, rather than a delayed boost',()=>{
 assert(cityMovementPace(.90,.45,true)>3.85)
 assert(cityMovementPace(.94,.45,true)>4.4)
 assert(cityMovementPace(.97,.45,true)>4.83)
})
