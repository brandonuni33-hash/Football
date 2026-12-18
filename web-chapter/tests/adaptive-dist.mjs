import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const output={}
 mkdirSync('captures/lab',{recursive:true})
 for(const mode of ['v6','adaptive']){
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace&dribble='+mode)
  await page.waitForFunction(()=>window.__lab&&document.querySelector('#lab-world').dataset.actor==='astra')
  await page.waitForFunction(()=>window.__renderTrace.length>=16,undefined,{timeout:60_000})
  await page.evaluate(()=>window.__renderTrace.length=0)
  const cdp=await page.context().newCDPSession(page)
  const coords=await page.locator('#move-joystick').boundingBox()
  const touch=[{id:1,x:coords.x+coords.width*.62,y:coords.y+coords.height*.5}]
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touch})
  await page.waitForFunction(()=>window.__renderTrace.length>=30,undefined,{timeout:60_000})
  const capture=await page.evaluate(()=>{
   const {__renderTrace:trace,__lab:l}=window
   const frameTimes=trace.slice(1).map((a,i)=>a.at-trace[i].at).sort((a,b)=>a-b)
   const seconds=(trace.at(-1).at-trace[0].at)/1000
   return {samples:trace.length,seconds,fps:Math.round((trace.length-1)/seconds),p95:frameTimes[Math.floor(frameTimes.length*.95)],steps:l.pose().footPlan,graphics:l.graphics(),ui:document.querySelector('#fps').textContent}
  })
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await cdp.detach()
  await page.screenshot({path:'captures/lab/adaptive-production-'+mode+'.png'})
  output[mode]=capture
 }
 console.log(JSON.stringify({output,err},null,2))
 assert.deepEqual(err,[])
 assert(output.adaptive.samples>=30&&output.v6.samples>=30,'renders play during touch on compiled files')
 assert.equal(output.adaptive.graphics.triangles,output.v6.graphics.triangles)
 writeFileSync('captures/lab/adaptive-browser-perf.json',JSON.stringify({output,err},null,2))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
