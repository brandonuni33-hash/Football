import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 await page.addInitScript(()=>{
  let q=new Map(),seq=0,t=0
  window.requestAnimationFrame=f=>{q.set(++seq,f);return seq}
  window.cancelAnimationFrame=id=>{q.delete(id)}
  window.stepDisplay=(n,ms)=>{
   if(!t)t=performance.now()
   for(let i=0;i<n;i++){t+=ms;const frame=q;q=new Map();for(const f of frame.values())f(t)}
  }
 })
 const results={}
 for(const legacy of [true,false]){
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace'+(legacy?'&fluidite=v2':''))
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  results[legacy?'v2':'v21']=await page.evaluate(()=>{
   const l=window.__lab,draw=(n,ms)=>window.stepDisplay(n,ms)
   l.setWorkshop('finish')
   draw(1,17)
   let foundGap=false
   for(let i=0;i<5;i++){
    const t=l.snapshot().time
    draw(1,8.33)
    if(l.snapshot().time===t){foundGap=true;break}
   }
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK',bubbles:true}))
   // Advance a display-only half tick by 1ms; the action is waiting for physics.
   draw(1,.25)
   const early=l.snapshot()
   window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyK',bubbles:true}))
   draw(64,8.33)
   const action=l.snapshot().labAction
   l.setWorkshop('adaptive')
   const initial=l.graphics()
   let t0=l.snapshot().time
   draw(112,33.34)
   const after=l.graphics(),simTime=l.snapshot().time-t0
   const c0=l.pose().camera
   document.querySelector('#camera').click()
   draw(1,16.67)
   const c1=l.pose().camera
   draw(22,16.67)
   const c2=l.pose().camera
   return {foundGap,early:early.labAction,action,initial,after,simTime,c0,c1,c2}
  })
 }
 console.log(JSON.stringify({results,err},null,2))
 assert(results.v21.foundGap)
 assert.equal(results.v21.early,null)
 assert.equal(results.v21.action?.kind,'laces','keyboard shot reaches the simulation at a 120Hz display cadence')
 assert(results.v21.after.scale<1&&results.v21.after.width<results.v21.initial.width)
 assert(Math.abs(results.v21.simTime-112*.03334)<.04,'render scaling must not change simulation time')
 assert(Math.abs(results.v21.c0[1]-results.v21.c1[1])<Math.abs(results.v21.c0[1]-results.v21.c2[1])*.42)
 assert.deepEqual(err,[])
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/lab-pacing.json',JSON.stringify({results,err},null,2))
 await page.screenshot({path:'captures/lab/lab-v21-fluid.png'})
 console.log(JSON.stringify({results,err},null,2))
}finally{await browser.close();await server.close()}
