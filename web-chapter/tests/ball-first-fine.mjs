import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const results={}
 for(const before of [true,false]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&suivi=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  results[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const walk=(x=0,z=0,more={})=>{l.series(1,{x,z,...more});return l.snapshot()}
   const cases={}
   for(const a of [.18,.29,.45,.62,.82,1]) for(const phase of [17,38,64]){
    l.reset();for(let i=0;i<phase;i++)walk(a)
    const start=l.snapshot(),startBeat=l.pose().beats
    const trace=[walk(a,0,{fineTap:true})]
    for(let i=0;i<70;i++)trace.push(walk(a))
    const active=trace.filter(s=>s.bodyFree)
    const last=active.at(-1),first=active[0],end=trace.at(-1)
    cases[[a,phase]]={had:start.carrier,started:first?.bodyFree??false,beatProgress:l.pose().beats-startBeat,maxPose:Math.max(...active.map(s=>s.microWeight)),ahead:Math.min(...active.map(s=>s.ball.x-s.p.x)),
     facing:last&&((last.ball.x-last.p.x)*last.p.fx+(last.ball.z-last.p.z)*last.p.fz)/last.gap,
     touches:last&&last.contacts.length-first.contacts.length,goalGap:last?.gap,range:Math.max(...active.map(s=>s.gap)),
     count:last?active.length:0,restart:end.contacts.length-start.contacts.length,speed:Math.hypot(start.p.vx,start.p.vz),reopened:end.bodyFree}
   }
   l.reset()
   const exits=[]
   for(const a of [.45,.62,.82]){
    l.reset();for(let i=0;i<38;i++)walk(a)
    const start=walk(a,0,{fineTap:true})
    let cue
    for(let i=0;i<68;i++){
     const next=walk(a)
     if(next.fineCue){cue=next;break}
    }
    const cut=[]
    for(let i=0;i<27;i++)cut.push(walk(.13,.21*start.firstFineSupport))
    const after=cut.at(-1),bonus=cut.find(s=>s.fineBurst)
    exits.push({a,seen:!!cue,takeoff:!!bonus,contacts:after.contacts.length-start.contacts.length,
     syntheticPositionChanges:after.positionUpdates-start.positionUpdates,head:after.carrier,beat:bonus?.fineExits})
   }
   const sprint=l.advance(6,{x:.9,z:0,sprint:true,fineTap:true}).bodyFree
   l.reset();const a=l.snapshot()
   l.ballProbe(3.2,0,0,0)
   for(let i=0;i<32;i++)l.view()
   const box=l.pose()
   const cameraBall=l.snapshot().ball.x
   l.reset()
   for(let i=0;i<32;i++)l.view()
   const idleFX=+document.querySelector('#ground-flow').style.opacity
   l.advance(38,{x:1,z:0,sprint:true})
   for(let i=0;i<11;i++)l.view()
   const sprintFX=+document.querySelector('#ground-flow').style.opacity
   l.reset()
   let minClearance=Infinity
   let renderedSamples=0
   for(let i=0;i<124;i++){
    const a=i/124*Math.PI*1.1
    l.series(1,{x:.18*Math.cos(a),z:.18*Math.sin(a)})
    if(i%5===0){
     l.view()
     minClearance=Math.min(minClearance,l.shoeClearance())
     renderedSamples++
    }
   }
   return {cases,exits,sprint,idleFX,sprintFX,minClearance,renderedSamples,cameraError:Math.abs(cameraBall-(box.focus?.[0]??box.camera[0])),playerAt:a.p.x,ballAt:l.snapshot().ball.x}
  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log(JSON.stringify(results,null,2))
 if(process.env.TUNE!=='1'){
  const a=results.after
  assert(a.renderedSamples===25&&a.minClearance>-.004&&a.minClearance>results.before.minClearance+.006)
  assert(a.exits.every(x=>x.seen&&x.takeoff&&x.syntheticPositionChanges===0),JSON.stringify(a.exits))
  assert(!a.sprint&&a.cameraError<.6&&a.idleFX===0&&a.sprintFX>0&&a.sprintFX<=.054)
  for(const [k,v] of Object.entries(a.cases)){
   if(v.had!=='player'&&!v.started)continue
   assert(v.started&&v.ahead>.15&&v.facing>.58&&v.touches===0&&!v.reopened&&v.goalGap<.72&&v.restart>0&&v.maxPose>.5&&v.beatProgress===4,JSON.stringify([k,v]))
  }
 }
}finally{await browser.close();await server.close()}
