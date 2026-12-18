import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test&dribble=v6')
 await page.waitForFunction(()=>window.__lab)
 const a=await page.evaluate(()=>{
  const l=window.__lab
  const samples=[]
  l.reset()
  l.series(28,{x:.33,z:0})
  const base=l.pose()
  let maxAnkle=0
  for(let i=0;i<118;i++){
   const input=i<52?{x:.09,z:.36}:i<89?{x:.32,z:-.22}:{x:0,z:0}
   l.series(1,input)
   const axes=l.pose()
   maxAnkle=Math.max(maxAnkle,...l.alignAstra())
   samples.push(axes)
  }
  const last=l.snapshot()
  return {base,samples,maxAnkle,last,skin:document.querySelector('#lab-world').dataset.actor}
 })
 const ix=a.samples.findIndex(s=>s.step>0)
 const atan=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
 const first=a.samples.slice(ix,ix+7)
 const footSteps=first.map((s,i)=>i?Math.max(...s.feet.map((p,j)=>Math.hypot(...p.map((x,k)=>x-first[i-1].feet[j][k])))):0)
 const footing={openingFrame:ix,footTravel:footSteps.reduce((a,b)=>a+b,0),
  initialBodyTurn:atan(first[0].yaw,a.base.yaw),bodyTurnOverOpening:atan(first.at(-1).yaw,first[0].yaw),
  steps:a.samples.at(-1).footPlan,maxAnkleGap:a.maxAnkle,
  contacts:a.last.contacts.length,maxContactError:Math.max(...a.last.contacts.map(h=>h.error)),skin:a.skin}
 console.log(JSON.stringify({footing,errors},null,2))
 if(process.env.TUNE!=='1'){
  assert.equal(footing.skin,'astra');assert(footing.openingFrame>=0)
  assert(footing.footTravel>.038,'a foot actually takes the first step')
  assert(footing.initialBodyTurn<.08,'first frame is not a torso snap')
  assert(footing.maxAnkleGap<.052,'native Astra ankles stay close to the physical ankles')
  assert(footing.maxContactError<=.013,'keep physical foot contacts')
  assert.deepEqual(errors,[])
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/close-appuis.json',JSON.stringify({footing,errors},null,2))
 // A static view and an actual preview pose during the small cut.
 await page.evaluate(()=>{window.__lab.reset();document.querySelector('#camera').click();window.__lab.view()})
 await page.screenshot({path:'captures/lab/astra-idle.png'})
 await page.evaluate(i=>{
  const l=window.__lab;l.series(28,{x:.33,z:0});l.advance(Math.max(4,i+6),{x:.09,z:.36});l.view()
 },footing.openingFrame)
 await page.screenshot({path:'captures/lab/astra-close-step.png'})
}finally{await browser.close();await server.close()}
