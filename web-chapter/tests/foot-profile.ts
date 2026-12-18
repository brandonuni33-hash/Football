import {test} from 'node:test'
import assert from 'node:assert/strict'
import {canCarryWithDominant,defaultFootProfile,footRating,footProfileKey,readFootProfile} from '../src/foot-profile'

test('handedness and weak-foot rating are independent and validated',()=>{
 assert.deepEqual(readFootProfile({getItem:()=>null}),defaultFootProfile)
 const storage={getItem:(key:string)=>key===footProfileKey?'{"dominantFoot":1,"weakFootRating":120}':null}
 assert.deepEqual(readFootProfile(storage),{dominantFoot:1,weakFootRating:99})
 assert.equal(footRating(-2),1)
 assert.equal(footRating(NaN),67)
})
test('outside needs a clear reach on the strong side; inside tolerates some offset',()=>{
 assert.equal(canCarryWithDominant(-.025,.32,.40,-.68,false,false,.40),true)
 assert.equal(canCarryWithDominant(-.025,.32,.40,.68,false,false,.40),false)
 assert.equal(canCarryWithDominant(.15,.32,.40,.68,false,true,.40),true)
 assert.equal(canCarryWithDominant(.15,.32,.40,.68,true,false,.40),false)
})
test('a very capable weak foot can take a neutral touch when the dominant one is planted',()=>{
 assert.equal(canCarryWithDominant(.02,.32,.40,-.68,false,true,.98),false)
 assert.equal(canCarryWithDominant(.02,.32,.40,-.68,false,true,.40),true)
})
