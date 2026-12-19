import test from 'node:test'
import assert from 'node:assert/strict'
import {CityPressAssist} from '../src/city-press-assist'

test('press is bounded, does not repeat on hold, and cannot skip cooldown',()=>{
 const press=new CityPressAssist(),nearest=()=>2
 assert.equal(press.update(true,3,10,nearest),true)
 assert.equal(press.player,2)
 assert.equal(press.update(true,4,10.8,()=>1),false)
 assert.equal(press.player,2)
 assert.equal(press.update(true,4,10.91,nearest),true)
 assert.equal(press.player,-1)
 press.update(false,4,11,nearest);press.update(true,4,11.1,nearest)
 assert.equal(press.player,-1)
 press.update(true,4,13,nearest)
 assert.equal(press.player,-1)
 press.update(false,4,13.1,nearest);press.update(true,4,13.2,()=>1)
 assert.equal(press.player,1)
})

test('release, lost possession, and unavailable teammates are safe',()=>{
 const press=new CityPressAssist(),nearest=()=>1
 press.update(true,0,0,nearest);assert.equal(press.player,-1)
 press.update(true,4,1,nearest);assert.equal(press.player,-1)
 press.update(false,4,1.1,nearest);press.update(true,4,1.2,()=>-1)
 assert.equal(press.player,-1)
 press.update(false,4,1.3,nearest);press.update(true,4,1.4,nearest)
 assert.equal(press.player,1)
 press.update(false,4,1.45,nearest)
 assert.equal(press.player,-1)
 press.reset();press.update(true,3,2,nearest);press.update(true,-1,2.1,nearest)
 assert.equal(press.player,-1)
})
