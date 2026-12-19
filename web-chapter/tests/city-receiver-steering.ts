import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chooseCityReceiver,leadCityReceiver,cityPassPace} from '../src/city-receiver'
import {citySteering} from '../src/city-steering'

test('a deliberate aim chooses the right teammate and targets their run',()=>{
 const b={x:0,z:0},p=[{id:1,x:4,z:-3,vx:0,vz:0},{id:2,x:4,z:3,vx:1,vz:0}]
 assert.equal(chooseCityReceiver(b,p,{x:1,z:-1},true),1)
 assert.equal(chooseCityReceiver(b,p,{x:1,z:1},true),2)
 const lead=leadCityReceiver(b,p[1])
 assert.equal(lead.id,2)
 assert(lead.distance>5&&lead.x>.8&&lead.z>0)
 assert(Math.abs(Math.hypot(lead.x,lead.z)-1)<.00001)
 assert(cityPassPace(9)>cityPassPace(2))
})
test('running free ignores ball corrections; close carry cannot steer backwards',()=>{
 assert.deepEqual(citySteering({x:2,z:0},{x:0,z:-1},2,false,0),{x:0,z:-2})
 const cut=citySteering({x:2,z:0},{x:0,z:-1},2,true,0)
 assert(cut.z<-.6&&Math.abs(cut.x)<.4*Math.abs(cut.z))
 const reversal=citySteering({x:2,z:0},{x:-1,z:0},2,true,-1)
 assert(reversal.x<-.8&&Math.abs(reversal.z)<.01)
 assert.deepEqual(citySteering({x:2,z:0},{x:0,z:0},0,true,0),{x:0,z:0})
})
