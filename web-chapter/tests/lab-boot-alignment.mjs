import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const cases=[{x:.22,z:.05},{x:.49,z:0},{x:0,z:.50},{x:0,z:-.50},{x:-.39,z:.32}]
 const reports=[]
 for(const mode of ['avant','corrigé']){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test&contact-visuel='+encodeURIComponent(mode))
  await p.waitForFunction(()=>window.__lab,null,{polling:100})
  const items=await p.evaluate(cases=>cases.flatMap(i=>{window.__lab.reset();return window.__lab.impactAudit(145,i)}),cases)
  assert(items.length>=25&&items.every(x=>typeof x.visible==='number'&&Number.isFinite(x.visible)))
  reports.push(items)
  await p.close()
 }
 assert.deepEqual(reports[1].map(({time,side,surface,proxy})=>({time,side,surface,proxy})),reports[0].map(({time,side,surface,proxy})=>({time,side,surface,proxy})),'Un ajustement visuel ne change pas la physique.')
 const stats=items=>{
  const distances=items.map(x=>Math.abs(x.visible)*1000).sort((a,b)=>a-b)
  return {samples:items.length,within15:distances.filter(x=>x<=15).length,p50:+distances[Math.floor(.5*distances.length)].toFixed(2),p90:+distances[Math.floor(.9*distances.length)].toFixed(2),max:+distances.at(-1).toFixed(2)}
 }
 const before=stats(reports[0]),after=stats(reports[1])
 console.log(JSON.stringify({units:'mm · modèle affiché, pied frappeur',before,after},null,2))
 assert(after.p90<=before.p90*.72)
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
