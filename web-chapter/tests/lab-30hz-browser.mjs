import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:2})
 await page.addInitScript(()=>{
  let queue=[],clock=0
  window.requestAnimationFrame=f=>queue.push(f)
  window.stepDisplay=(n,ms)=>{
   if(!clock)clock=performance.now()
   for(let i=0;i<n;i++){clock+=ms;const frame=queue;queue=[];for(const f of frame)f(clock)}
  }
 })
 const result={}
 for(const old of [true,false]){
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace&diag=1'+(old?'&net=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100})
  const stats=await page.evaluate(()=>{
   const l=window.__lab
   window.stepDisplay(1,17)
   const start=l.graphics(),t=l.snapshot().time
   window.stepDisplay(147,1000/30)
   return {start,end:l.graphics(),elapsed:l.snapshot().time-t,
    label:document.querySelector('#fps').textContent}
  })
  result[old?'before':'after']=stats
  await page.screenshot({path:old?'/tmp/stp-net-before.png':'/tmp/stp-net-after.png'})
 }
 console.log(JSON.stringify(result,null,2))
 assert.equal(result.before.end.scale,.65)
 assert.equal(result.after.end.scale,1)
 assert.equal(result.before.elapsed,result.after.elapsed)
 assert(result.after.end.width>result.before.end.width)
 assert.equal(result.after.end.triangles,result.before.end.triangles)
}finally{await browser.close();await server.close()}
