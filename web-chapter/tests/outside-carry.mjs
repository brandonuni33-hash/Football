import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
let report={},errors=[]
try{
 for(const before of [false,true]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&conduite=contacts':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const tick=(x,z=0)=>{l.series(1,{x,z});return l.snapshot()}
   const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)]
   const run=(stick,lane)=>{
    l.reset();l.ballProbe(.405,lane,0,0)
    const a=Array.from({length:156},()=>tick(stick))
    const b=a.at(-1),stable=a.slice(60),offset=stable.map(s=>s.ball.z-s.p.z)
    const feet=b.contacts.map(c=>c.side)
    return {median:median(offset),min:Math.min(...offset),max:Math.max(...offset),central:offset.filter(v=>Math.abs(v)<.09).length,
     surfaces:b.contacts.reduce((s,c)=>(s[c.surface]=(s[c.surface]||0)+1,s),{}),
     dominant:feet.filter(s=>s===-1).length,weak:feet.filter(s=>s===1).length,count:feet.length,
     error:Math.max(0,...b.contacts.map(c=>c.error)),aligned:Math.min(1,...b.contacts.map(c=>c.alignment)),
     gap:median(stable.map(s=>s.gap)),grip:Math.max(...a.map(s=>s.gripNow)),teleports:b.positionUpdates, x:b.ball.x}
   }
   const dominant={};for(const strength of [.18,.27,.35,.47])dominant[strength]=run(strength,.045)
   const weak=run(.27,-.15)
   const center=run(.27,0)
   return {dominant,weak,center}
  })
  await page.evaluate(()=>{
   const l=window.__lab
   document.querySelector('#camera').click()
   l.reset()
   for(let i=0;i<125;i++)l.advance(1,{x:.27,z:0})
   const n=l.snapshot().contacts.length
   for(let i=0;i<20&&l.snapshot().contacts.length===n;i++)l.advance(1,{x:.27,z:0})
   l.view()
  })
  mkdirSync('captures/lab',{recursive:true})
  await page.screenshot({path:`captures/lab/outside-carry-${before?'before':'after'}.png`})
  await page.close()
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/outside-carry.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({report,errors},null,2))
 if(process.env.TUNE!=='1'){
  let a=report.after,b=report.before
  for(const strength of [.18,.27,.35,.47]){
   const x=a.dominant[strength],old=b.dominant[strength]
   assert(x.count>=5&&x.surfaces.outside/x.count>=.70)
   assert(x.median>old.median+.035&&x.median>.12&&x.max<.31&&x.central===0)
   assert(x.error<=.013&&x.aligned>.86&&x.grip===0&&x.teleports===1)
  }
  assert(a.weak.median<-.12&&a.weak.weak>=a.weak.count*.85)
  assert(a.center.median>.12&&a.center.surfaces.outside/a.center.count>.65)
  assert.deepEqual(errors,[])
 }
}finally{await browser.close();await server.close()}
