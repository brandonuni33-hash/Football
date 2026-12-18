import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const url=server.resolvedUrls.local[0]+'lab.html?test'
 const all={}
 for(const query of ['&feinte=v1.3','']){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[query?'v13':'v14']=await page.evaluate(()=>{
   const l=window.__lab
   const take=(x,z,frames,fine=true)=>{
    const a=l.snapshot(), trace=[]
    for(let i=0;i<frames;i++){
     l.series(1,{x,z,fine})
     const pose=l.pose(),s=l.snapshot(),[left,right]=l.visibleShoulders(),feet=l.visibleAnkles()
     const tilt=Math.atan2(left[1]-right[1],Math.hypot(left[0]-right[0],left[2]-right[2]))
     trace.push({tilt,feet,support:s.support,plan:s.plan??null,hits:s.contacts.length,free:s.bodyFree,
       lean:pose.feintLean,feints:pose.feintBeats,reversals:pose.feintReversals,unlock:pose.feintUnlock,phase:pose.microPhase,side:pose.rhythmSide,beats:pose.beats})
    }
    const s=l.snapshot()
    return {travel:[s.p.x-a.p.x,s.p.z-a.p.z],ball:[s.ball.x-a.ball.x,s.ball.z-a.ball.z],hits:s.contacts.slice(a.contacts.length),
     speed:Math.hypot(s.p.vx,s.p.vz), trace}
   }
   l.reset()
   l.ballProbe(0,6.45,0,0)
   const setup=take(.27,0,38)
   const first=take(.165,.27,7),reverse=take(.165,-.27,8),again=take(.165,.27,7)
   const held=take(.165,.27,42),neutral=take(0,0,27)
   const noBall={setup,first,reverse,again,held,neutral}
   l.reset()
   const still=take(0,0,52)
   const closeA=take(.14,.245,6),closeB=take(.18,-.265,7)
   const exit=take(.47,0,31,false)
   const withBall={still,closeA,closeB,exit}
   return {noBall,withBall,actor:document.querySelector('#lab-world').dataset.actor}
  })
 }
 const peak=(samples,x)=>Math.max(...samples.map(s=>Math.abs(s[x])))
 const stats={}
 for(const [m,d] of Object.entries(all)){
  const {setup,first,reverse,again,held,neutral}=d.noBall
  const side0=reverse.trace[0].side
  const footOff=reverse.trace.findIndex(r=>r.side!==side0)
  const base=setup.trace.at(-1).tilt
  const swing=arr=>arr.map(x=>+(x.tilt*180/Math.PI).toFixed(1))
  const heldTrigger=held.trace.at(-1).feints-again.trace.at(-1).feints
  stats[m]={actor:d.actor,peakFirst:peak(first.trace,'tilt'),peakReverse:peak(reverse.trace,'tilt'),
   firstTilt:swing(first.trace),reverseTilt:swing(reverse.trace),base,footOff,
   trigger:first.trace.at(-1).feints,reversals:again.trace.at(-1).reversals,
   heldTrigger,maxNeutral:peak(neutral.trace.slice(18),'lean'),
   contact:[d.withBall.closeA.hits.length,d.withBall.closeB.hits.length,d.withBall.exit.hits.length],
   ballIdle:d.withBall.still.ball,visibleStance:Math.max(...first.trace.concat(reverse.trace,again.trace).map(s=>Math.min(...s.feet.map(f=>f[1])))),
  }
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/feint-v14.json',JSON.stringify({stats,all,err}))
 await page.evaluate(()=>{const l=window.__lab;l.reset();document.querySelector('#camera').click();l.advance(30,{x:.27,z:0,fine:true});l.advance(4,{x:.165,z:.27,fine:true})})
 await page.screenshot({path:'captures/lab/feint-v14-first.png'})
 await page.evaluate(()=>window.__lab.advance(5,{x:.165,z:-.27,fine:true}))
 await page.screenshot({path:'captures/lab/feint-v14-counter.png'})
 console.log(JSON.stringify({stats,err},null,2))
 if(process.env.TUNE!=='1'){
  const b=stats.v13,a=stats.v14,d=all.v14.noBall
  assert.equal(a.actor,'astra')
  assert(a.trigger===1&&a.reversals>=2)
  assert(a.peakFirst>b.peakFirst+.06,'visible shoulder shift, not just an intent flag')
  assert(a.peakReverse>b.peakReverse+.06,'visible counter-feint')
  assert(d.first.trace[3].lean*d.reverse.trace[3].lean<0,'shoulder changes direction within four simulation frames')
  assert(a.footOff>=0&&a.footOff<b.footOff,'reversal transfers support earlier than V1.3')
  assert(a.heldTrigger===0&&a.maxNeutral<.03)
  assert(a.contact[0]===0&&a.contact[1]===0&&a.contact[2]>0)
  assert(Math.hypot(...a.ballIdle)<.015)
  assert(a.visibleStance<.12)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
