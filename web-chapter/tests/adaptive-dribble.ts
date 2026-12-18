import test from 'node:test'
import assert from 'node:assert/strict'
import {AdaptiveIntent,adaptiveDefaults as s,chooseBoot,dribbleCapability,labCapability,softRelease} from '../src/adaptive-dribble'
const tick=1/60
const profile=(x:number,fine=false,sprint=false)=>{
 const model=new AdaptiveIntent()
 let f=model.sample(tick,{x,z:0,fine,sprint},s,labCapability)
 for(let i=0;i<30;i++)f=model.sample(tick,{x,z:0,fine,sprint},s,labCapability)
 return f
}
test('Continuous analog speed; micro stick actuates under half a metre per second',()=>{
 assert.equal(profile(.1).speed,0)
 let prev=0
 for(let x=0;x<=1;x+=.001){
  const v=profile(x).speed
  assert(v>=prev-1e-8&&v-prev<.006)
  prev=v
 }
 assert(profile(.22).speed<.5)
 assert.equal(profile(1).speed,3.75)
 assert.equal(profile(1,false,true).speed,5.5)
})
test('Not a static sprint / finesse toggle: releasing smoothly gives burst',()=>{
 const model=new AdaptiveIntent()
 const fine=()=>model.sample(tick,{x:.43,z:0,fine:true},s,labCapability)
 for(let i=0;i<35;i++)fine()
 assert(fine().fine>.97)
 const burst=model.sample(tick,{x:1,z:0,sprint:true},s,labCapability)
 assert(burst.burst>.9&&burst.speed>5&&burst.gait.weight===0)
 assert(burst.fine<.7&&burst.acceleration>1.3)
})
test('Context, not a random alternation, chooses both boot surfaces and a retreat',()=>{
 const a={lateral:-.14,forward:.33,exit:.65,back:.2,preferred:-1 as const,support:0 as const,last:0 as const,
  lastAge:2,speed:.6,gap:.39,fine:.8,precision:.64,weakFoot:.67}
 assert.deepEqual(chooseBoot(a),{side:-1,surface:'inside'})
 assert.deepEqual(chooseBoot({...a,lateral:.16}),{side:1,surface:'outside'})
 assert.deepEqual(chooseBoot({...a,back:-.8}),{side:-1,surface:'sole'})
 assert.deepEqual(chooseBoot(a),chooseBoot(a))
})
test('Career control and weak-foot ability map to distinct rollout using existing keys',()=>{
 const youth=dribbleCapability({controle:35,dribble:42,vitesse:64},35)
 const pro=dribbleCapability({controle:84,dribble:85,vitesse:64},88)
 const f=profile(.4,true)
 assert(pro.dexterity>youth.dexterity)
 assert(softRelease(f,.38,s,youth,true,.2)>softRelease(f,.38,s,pro,true,.2))
 assert(softRelease(f,.38,s,pro,true,.2)>=softRelease(f,.38,s,pro,false,.2))
 assert(softRelease(f,.38,{...s,power:1.2},pro,false,.2)>softRelease(f,.38,s,pro,false,.2))
})
test('Look at circular stick angle through the ±π seam',()=>{
 const m=new AdaptiveIntent()
 m.sample(tick,{x:.01,z:-.4},s,labCapability)
 const f=m.sample(tick,{x:-.01,z:-.4},s,labCapability)
 assert(Math.abs(f.turn)<.06)
})
