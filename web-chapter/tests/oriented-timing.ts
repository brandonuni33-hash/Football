import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,touchOutput,type TouchRequest} from '../src/oriented-touch'
const r:TouchRequest={stick:{x:1,z:0},offset:0,approach:1,pressure:0,balance:1,skill:.64,
 weak:false,incoming:{x:-4,z:0},facing:{x:1,z:0}}
const touch=(x:number,z:number,offset=0)=>touchOutput({...r,stick:{x,z},offset},defaults)
const speed=(out:ReturnType<typeof touch>)=>Math.hypot(out.x,out.z)
for(const [x,z,gesture] of [[.72,0,'forward'],[-.72,0,'pull'],[0,.72,'side'],[0,-.72,'side']] as const){
 test(gesture+' '+x+','+z+' prefers the impact frame over both early and late input',()=>{
  const on=touch(x,z),early=touch(x,z,.20),late=touch(x,z,-.11)
  assert.equal(on.gesture,gesture);assert.equal(on.timing,'Au contact')
  assert.equal(early.timing,'Trop tôt');assert.equal(late.timing,'Tardif')
  assert(speed(on)<speed(early)&&speed(on)<speed(late))
  assert(on.risk<early.risk&&on.risk<late.risk)
  assert(on.x*x+on.z*z>0&&early.x*x+early.z*z>0&&late.x*x+late.z*z>0)
 })
}
for(const t of [0,.16,-.083])for(const amount of [.25,.60,.95]){
 test('rear > side > forward at equal input '+amount+' and timing '+t,()=>{
  assert(speed(touch(-amount,0,t))>speed(touch(0,amount,t)))
  assert(speed(touch(0,amount,t))>speed(touch(amount,0,t)))
 })
}
test('neutral stays at the boot with an easy service',()=>{
 const n=touch(0,0,.4)
 assert.equal(n.gesture,'cushion');assert(speed(n)<.12)
})
