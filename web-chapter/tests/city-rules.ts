import test from 'node:test'
import assert from 'node:assert/strict'
import {crossedLine} from '../src/city-rules'
const p=(x:number,z=0,y=.115)=>({x,y,z})
test('Le ballon entier doit franchir la ligne sous la barre',()=>{
 for(const s of [-1,1]){
  const a=p(s*15.95)
  assert.equal(crossedLine(a,p(s*16.11),0),undefined)
  const goal=crossedLine(a,p(s*16.21),1)!
  assert.equal(goal.kind,'goal')
  assert.equal(goal.team,s===1?0:1)
  assert.notEqual(crossedLine(p(s*16,0,1.94),p(s*16.17,0,1.94),0)!.kind,'goal')
  assert.notEqual(crossedLine(p(s*16,2.13),p(s*16.17,2.13),0)!.kind,'goal')
 }
})
test('Dernière touche et première ligne franchie au coin',()=>{
 assert.equal(crossedLine(p(16,3),p(16.2,3),1)!.kind,'corner')
 assert.equal(crossedLine(p(16,3),p(16.2,3),0)!.kind,'clearance')
 assert.equal(crossedLine(p(16,8.2),p(16.2,8.4),1)!.kind,'touch')
 assert.equal(crossedLine(p(-16,8),p(-16.2,8.23),1)!.kind,'clearance')
 assert.equal(crossedLine(p(9,-8),p(9,-8.4),1)!.team,0)
})
