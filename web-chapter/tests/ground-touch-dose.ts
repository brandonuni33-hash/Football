import test from 'node:test'
import assert from 'node:assert/strict'
import {groundTouchPace as dose} from '../src/ground-touch-dose'
test('the first close contact gives the same direction a firmer roll',()=>{
 const s=dose(.45,0,.32,0,.35,0,1,0,1.3,.47)
 assert(s>.83&&s<.93)
})
test('there is no boost beyond the close-control window or without an impulse',()=>{
 assert.equal(dose(.45,0,.53,0,.35,0,1,0,1.3,.47),.45)
 assert.equal(dose(0,0,.32,0,.35,0,1,0,1.3,.47),0)
})
test('does not amplify a backward contact into the legs or a wrong direction',()=>{
 assert.equal(dose(-.45,0,.32,0,.35,0,-1,0,1.3,.47),.45)
 assert.equal(dose(.45,0,.32,0,.35,0,0,1,1.3,.47),.45)
})
test('the projected end of an enhanced roll stays in reach',()=>{
 for(const g of [.31,.38,.43,.48]){
  const base=.38, s=dose(base,0,g,0,.12,0,1,0,1.7,.64)
  const t=.167
  assert(s>=base)
  assert(g+(s-.12)*t-1.7*t*t/2<=.515+1e-8)
 }
})
