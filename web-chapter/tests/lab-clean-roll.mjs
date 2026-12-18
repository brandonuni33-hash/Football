import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const trials=[]
 for(const mode of ['avant','roulé']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(base+'lab.html?test&premiere-touche='+mode)
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  const out=await page.evaluate(()=>{
   const a=window.__lab, tracks=[]
   for(const stick of [.065,.10,.15,.20,.28,.48,.68,.94]){
    a.reset()
    const inputs=Array.from({length:220},()=>({x:stick,z:0,analogMovement:true}))
    const a0=a.collisionAudit(inputs)
    const ev=a0.contacts
    tracks.push({stick,first:ev[0]?.exit??0,latency:ev[0]?.time??99,has:ev.length,
     minInterval:Math.min(...ev.slice(1).map((e,i)=>e.time-ev[i].time)),
     lost:a0.out.filter(o=>o.carrier!=='player').length,
     maxGap:Math.max(...a0.out.map(o=>o.gap)),depth:Math.max(...a0.out.map(o=>o.depth)),
     strong:ev.filter(e=>e.side===-1).length})
   }
   return tracks
  })
  trials.push(out);console.log(mode,JSON.stringify(out))
  await page.close()
 }
 if(!process.env.STP_COMPARE_ONLY)for(const [i,s] of trials[1].entries()){
  const b=trials[0][i]
  if(s.stick<=.20){
   assert(s.first>=.55&&s.first>b.first*1.30,JSON.stringify(s))
   assert(s.has<=b.has&&s.latency<=b.latency+.05,JSON.stringify(s))
   assert(s.lost===0&&s.maxGap<.57&&s.depth<.008,JSON.stringify(s))
  }
  if(s.stick>=.48)assert(Math.abs(s.first-b.first)<.02,JSON.stringify(s))
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
