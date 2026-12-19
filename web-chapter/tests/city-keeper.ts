import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CityKeeper,bodyBlock,parry,sweptGlove,threat} from '../src/city-keeper'

test('keeper reads incoming shots, not crosses, passes away or shots over the bar',()=>{
 const b={x:10,y:.30,z:0,vx:15,vy:1,vz:0}
 assert(threat(b,1))
 assert(threat({...b,x:-10,vx:-15},-1))
 assert(!threat(b,-1))
 assert(!threat({...b,vz:9},1))
 assert(!threat({...b,y:2.2,vy:6},1))
 assert(!threat({...b,vx:.1},1))
})
test('real reaction delay, lateral acceleration cap and recovery',()=>{
 const k=new CityKeeper(1), b={x:9,y:.25,z:.3,vx:14,vy:0,vz:3.2}
 for(let i=0;i<6;i++)k.step(b,1/60)
 assert.equal(k.reach,0)
 k.step(b,1/60);assert(k.reach>0)
 for(let i=0;i<16;i++)k.step(b,1/60)
 assert(k.z>.25&&k.z<1.69);assert(Math.abs(k.vz)<=4.05)
 k.recovery=.48;k.step(b,1/60);assert(k.recovery<.48)
 const v=parry(b,k,true);assert(v.x<0&&v.y>0&&Math.abs(v.z)>1)
})
test('actual swept glove intersects fast shots, not shots beyond its reach',()=>{
 const a={x:14,y:1,z:.65},b={x:15,y:1,z:.65},g={x:14.5,y:1,z:.65}
 assert(sweptGlove(a,b,g,g)!<.5)
 assert.equal(sweptGlove(a,b,{...g,z:.30},{...g,z:.30}),undefined)
 assert.equal(sweptGlove(g,g,g,g),undefined)
 assert.equal(bodyBlock({...a,y:.2,z:0},{...b,y:.2,z:0},15,0,1)!>.5,true)
 assert.equal(bodyBlock(a,b,15,0,1),undefined)
 const t=bodyBlock({x:14.5,y:.15,z:0},{x:14.51,y:.15,z:0},14.74,0,1,14.93,0)
 assert(t!==undefined&&t>0&&t<1)
})
