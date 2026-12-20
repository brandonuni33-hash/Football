import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const baseline=process.env.STP_REFERENCE
if(!baseline)throw Error('STP_REFERENCE doit pointer vers la compilation de 37857db')
const config={preview:{port:0,host:'127.0.0.1'},logLevel:'error'}
const servers=await Promise.all([preview({...config,root:baseline,configFile:false}),preview(config)])
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const results=[]
 for(const server of servers){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test')
  await page.waitForFunction(()=>window.__lab)
  results.push(await page.evaluate(()=>{
   const l=window.__lab,r={}
   for(const [name,seq] of Object.entries({
    walk:[[30,{x:.18,z:0}],[22,{x:.19,z:.04}]],
    sprint:[[42,{x:1,z:0,sprint:true}],[20,{x:.8,z:.5,sprint:true}]],
    fin:[[30,{x:.35,z:0}],[45,{x:.28,z:.1,fine:true}],[24,{x:.45,z:-.2}]],
   })){
    l.reset();for(const [n,i] of seq)l.advance(n,i)
    const s=l.snapshot();r[name]={p:s.p,ball:s.ball,contacts:s.contacts,freeSteps:s.freeSteps,carrier:s.carrier}
   }
   return r
  }))
  await page.close()
 }
 assert.deepEqual(results[0],results[1])
 console.log('3 routines physiques du Dribble Lab strictement identiques au build de référence.')
}finally{await browser.close();await Promise.all(servers.map(s=>new Promise(r=>s.httpServer.close(r))))}
