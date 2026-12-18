import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(()=>{
  let queue=[],clock=0
  window.requestAnimationFrame=f=>queue.push(f)
  window.stepDisplay=(n,ms)=>{
   if(!clock)clock=performance.now()
   for(let i=0;i<n;i++){clock+=ms;const frame=queue;queue=[];for(const f of frame)f(clock)}
  }
 })
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace&commandes=simples')
 await page.waitForFunction(()=>window.__lab,null,{polling:100})
 assert.equal(await page.locator('#lab-pad [data-act="sprint"]').count(),0)
 const box=await page.locator('.stp-stick').boundingBox()
 assert(box)
 const mx=box.x+box.width*.5+11,my=box.y+box.height*.5-7
 const sample=n=>page.evaluate(n=>Array.from({length:n},()=>!!window.__lab.sample().sprint),n)
 const move=async a=>page.mouse.move(mx+(.06+.94*a)*box.width*.43,my)
 await page.mouse.move(mx,my)
 await page.mouse.down()
 const neutral=await page.evaluate(()=>window.__lab.sample())
 assert.equal(neutral.x,0);assert.equal(neutral.z,0)
 const shifted=await page.locator('.stp-stick').boundingBox()
 assert(Math.abs(shifted.x+shifted.width*.5-mx)<1)
 await move(.19);assert.deepEqual(await sample(14),Array(14).fill(false))
 await move(.90);assert.deepEqual(await sample(14),Array(14).fill(false))
 await move(1);assert.deepEqual(await sample(7),[false,false,false,false,false,false,true])
 const spring=await page.evaluate(()=>window.__lab.sample().sprintEffort)
 assert(spring>0&&spring<.5,'acceleration starts progressively')
 await move(.90);assert.deepEqual(await sample(3),[true,true,true])
 await move(.82);assert.deepEqual(await sample(3),[false,false,false])
 await move(1);assert.deepEqual(await sample(4),Array(4).fill(false),'brief rim touch does not start sprint')
 await page.mouse.up();assert.deepEqual(await sample(1),[false])
 const metrics=await page.evaluate(()=>{
  const l=window.__lab
  const chart=(n,ms)=>{
   const count=window.__renderTrace.length,t=l.snapshot().time
   window.stepDisplay(n,ms)
   return {draws:window.__renderTrace.length-count,sim:l.snapshot().time-t}
  }
  window.stepDisplay(1,17)
  const base=l.graphics()
  const fast=chart(120,1000/120),normal=chart(60,1000/60)
  const slowed=chart(64,1000/40),after=l.graphics()
  return {base,after,fast,normal,slowed,blur:getComputedStyle(document.querySelector('.telemetry')).backdropFilter}
 })
 assert.equal(metrics.blur,'none')
 assert(metrics.fast.draws>=119&&metrics.fast.draws<=121)
 assert(metrics.normal.draws>=59&&metrics.normal.draws<=61)
 assert(Math.abs(metrics.fast.sim-1)<.035&&Math.abs(metrics.normal.sim-1)<.035)
 assert(metrics.after.width<metrics.base.width)
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test&commandes=simples&sprint=bouton&fps=avant')
 await page.waitForFunction(()=>window.__lab,null,{polling:100})
 assert.equal(await page.locator('#lab-pad [data-act="sprint"]').count(),1)
 const baseline=await page.evaluate(()=>window.__lab.graphics())
 assert(metrics.base.width<baseline.width)
 assert.deepEqual(errors,[])
 const capture=async (original)=>{
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace&commandes=simples'+(original?'&cadence=avant':''))
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  return await page.evaluate(()=>{
   const l=window.__lab
   window.stepDisplay(1,17)
   const start=window.__renderTrace.length,t=l.snapshot().time
   window.stepDisplay(110,1000/110)
   const middle=window.__renderTrace.length,midT=l.snapshot().time
   for(let i=0;i<60;i++)window.stepDisplay(1,i%2?13.5:19.833333)
   return {draws110:middle-start,draws60Jitter:window.__renderTrace.length-middle,
    sim110:midT-t,sim60Jitter:l.snapshot().time-midT,gfx:l.graphics()}
  })
 }
 const previousCadence=await capture(true),restoredCadence=await capture(false)
 assert.equal(previousCadence.draws110,55)
 assert.equal(restoredCadence.draws110,110)
 assert.equal(restoredCadence.draws60Jitter,60)
 assert.equal(previousCadence.sim110,restoredCadence.sim110)
 assert.deepEqual(previousCadence.gfx,restoredCadence.gfx)
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({metrics,baseline,previousCadence,restoredCadence,pixelRatio:(metrics.base.width*metrics.base.height)/(baseline.width*baseline.height)},null,2))
}finally{await browser.close();await server.close()}
