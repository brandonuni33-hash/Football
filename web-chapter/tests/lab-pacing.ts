import {test} from 'node:test'
import assert from 'node:assert/strict'
import {driveLabSteps,LabPacing} from '../src/lab-pacing'
const step=1/60

test('a 120Hz display does not eat a press between physics steps',()=>{
 let queued=true,samples=0
 const hits:boolean[]=[]
 const sample=()=>{samples++;const value=queued;queued=false;return value}
 const half=driveLabSteps(step/2,step,sample,v=>hits.push(v))
 assert.equal(samples,0)
 driveLabSteps(half+step/2,step,sample,v=>hits.push(v))
 assert.equal(samples,1);assert.deepEqual(hits,[true])
})

test('a catch-up frame applies one shot and preserves held input',()=>{
 let shot=true
 const seen:{shot:boolean;sprint:boolean}[]=[]
 driveLabSteps(3.1*step,step,()=>{const v={shot,sprint:true};shot=false;return v},v=>seen.push(v))
 assert.deepEqual(seen,[{shot:true,sprint:true},{shot:false,sprint:true},{shot:false,sprint:true}])
})

test('unstable delivery lowers only rendering resolution and recovery is gradual',()=>{
 const g=new LabPacing()
 assert.equal(g.observe(59,.02),1)
 assert.equal(g.observe(22,.6),1,'an isolated stall is ignored')
 g.observe(60,.01)
 assert.equal(g.observe(46,.3),1)
 assert.equal(g.observe(46,.3),.9)
 assert.equal(g.observe(60,.01),.9)
 for(let i=0;i<4;i++)g.observe(60,.01)
 assert.equal(g.scale,.95)
 for(let i=0;i<60;i++)g.observe(30,.8)
 assert.equal(g.scale,.65)
 for(let i=0;i<60;i++)g.observe(60,.01)
 assert.equal(g.scale,1)
 g.observe(34,.8);g.reset()
 assert.equal(g.observe(34,.8),1,'reset clears timing history')
})

test('regular 30Hz with main-thread headroom stops degrading resolution',()=>{
 const g=new LabPacing()
 for(let i=0;i<15;i++)g.observe(30,1,true,true)
 assert.equal(g.scale,1)
 for(let i=0;i<6;i++)g.observe(30,1,true,false)
 assert.equal(g.scale,.65,'high or irregular cost still gets rendering help')
 for(let i=0;i<18;i++)g.observe(30,1,true,true)
 assert.equal(g.scale,1,'restore quality by measured increments, not a jump')
 assert.equal(g.observe(37,.5,true,false),.88,'drop again if the next window is genuinely irregular')
})
