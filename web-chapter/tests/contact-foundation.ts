import test from 'node:test'
import assert from 'node:assert/strict'
import {ContactResolver,SupportPlanner,TouchPlanner} from '../src/contact-foundation'
import {replaySample} from '../src/contact-replays'
test('applies one bounded assisted impulse against the already solved velocity',()=>{
 const r=new ContactResolver(), post={x:.25,y:0,z:0}, target={x:.75,y:0,z:0}
 assert.deepEqual(r.resolve(1,4,2,post,target,.4),[.8,0,0])
 assert.equal(r.resolve(1,5,2,post,target,.4),undefined)
 assert.deepEqual(r.resolve(2,5,2,post,post,.4),[0,0,0])
 assert.equal(r.resolve(3,5,2,post,target,.4),undefined)
 assert.deepEqual(r.resolve(3,6,2,post,target,1),[1,0,0])
})
test('keeps an appui anchor until support changes',()=>{
 const r=new SupportPlanner()
 r.sample(1,[{x:0,y:.08,z:0},{x:1,y:.08,z:0}])
 r.sample(1,[{x:.012,y:.09,z:0},{x:1,y:.08,z:.05}])
 assert.equal(r.slip,.012)
 r.sample(-1,[{x:0,y:.15,z:0},{x:1,y:.08,z:.05}])
 assert.equal(r.anchor.x,1);assert.equal(r.slip,0)
})
test('a loaded boot does not reach across its far side; mirrored intents pick the symmetric surface',()=>{
 const r=new TouchPlanner()
 for(const sign of [-1,1] as const){
  const ans=r.next({side:sign,surface:'outside',preferred:sign,support:sign,forward:.28,lateral:-sign*.12,stickAcross:sign*.4,gap:.34,speed:.5,arcRate:.6,first:false,cut:true})
  assert.equal(ans.side,-sign);assert.equal(ans.surface,'inside');assert.equal(ans.curved,true)
 }
})
test('the replay is deterministic and neutral during the stop window',()=>{
 for(let i=0;i<200;i++)assert.deepEqual(replaySample('circle055',i),replaySample('circle055',i))
 assert.deepEqual(replaySample('stop',60),{x:0,z:0})
 assert.ok(replaySample('stop',115).x>.1)
})
