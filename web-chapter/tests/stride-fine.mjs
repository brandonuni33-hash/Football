import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]+'lab.html?test&canal=candidate&pack=course-appuis'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await page.goto(base)
 await page.waitForFunction(()=>window.__lab,null,{polling:100})
 const report=await page.evaluate(()=>{
  const l=window.__lab,counts=[]
  l.reset()
  l.series(100,{x:0,z:0,fine:true,fineTap:true})
  const stand=l.snapshot().bodyFree
  l.reset()
  for(let i=0;i<80;i++){
   l.series(1,{x:.18,z:0,fineTap:i===0,fine:i===0,analogMovement:true})
   if(i%8===0)l.view()
   const left=l.snapshot().fineRemaining
   if(counts.at(-1)!==left)counts.push(left)
  }
  l.reset()
  l.series(1,{x:.17,z:0,fine:true,fineTap:true,analogMovement:true})
  const badge=l.advance(9,{x:.17,z:0,fine:true,analogMovement:true}).fineRemaining
  const label=document.querySelector('.stp-technical').dataset.remaining
  l.series(15,{x:1,z:0,fine:true,sprint:true,analogMovement:true})
  return {stand,counts,badge,label,sprint:l.snapshot().bodyFree}
 })
 console.log(report)
 assert(report.stand&&!report.sprint)
 assert.deepEqual(report.counts,[4,3,2,1,0])
 assert.equal(report.label,String(report.badge))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
