import {createMatch} from '../src/sim'
import assert from 'node:assert/strict'
for(const left of [false,true]){
 const m=await createMatch('Test',left)
 const contacts=[]
 for(let i=0;i<216;i++){
  m.step(1/60,{x:i<160?.63:0,z:i<70?0:i<100?.5:i<135?-.6:0})
  const c=m.players[0].boot
  if(c&&Math.abs(c.age)<.001)contacts.push([i,c.side,c.surface])
 }
 console.log(left?'Gauche':'Droit',contacts)
 assert.equal(contacts[0][1],left?1:-1)
 assert.equal(new Set(contacts.map(c=>c[1])).size,2)
 assert.equal(new Set(contacts.map(c=>c[2])).size,4)
 assert.equal(m.players[0].boot?.surface,'sole')
 m.dispose()
}
