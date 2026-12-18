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
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&cheville=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab; const rad=n=>Math.atan2(Math.sin(n),Math.cos(n))
   function run(stick,lane,side){
    l.reset();l.ballProbe(.405,lane,0,0)
    let obs=[],frames=[]
    const foot=side===1?0:1
    for(let i=0;i<100;i++){
     l.series(1,{x:stick,z:0})
     const s=l.snapshot();const p=l.pose()
     const yaw=rad(l.visibleFootHeadings()[foot]-p.yaw)
     const last=s.contacts.at(-1),n=s.contacts.length
     const f={i,yaw,toeIn:-side*yaw,side:s.plan?.side,surface:s.plan?.surface,age:s.plan?.age,hit:s.plan?.hit}
     frames.push(f)
     if(n&&last.surface==='outside'&&last.side===side&&n>(frames[i-1]?.n??0)){
      obs.push({touch:f,early:frames[i-2]??null,ready:frames[i-1]??null,gap:s.gap,lean:l.pose().ankles[foot],error:last.error})
     }
     f.n=n
    }
    const s=l.snapshot()
    return {obs,x:s.ball.x,offset:s.ball.z-s.p.z,surfaces:s.contacts.map(c=>c.surface),speed:Math.hypot(s.p.vx,s.p.vz),grip:s.gripNow}
   }
   const right=run(.27,.16,-1),left=run(.27,-.16,1),runStraight=run(.73,.15,-1)
   const cuts=[-1,1].map(side=>[12,41,42].map(phase=>{
    l.reset();l.ballProbe(.36,side*.09,0,0)
    l.series(phase,{x:.35,z:0})
    const n=l.snapshot().contacts.length
    l.series(18,{x:0,z:-side*.35})
    return l.snapshot().contacts.slice(n).map(c=>c.surface)
   }))
   return {right,left,runStraight,cuts}
  })
  await page.evaluate(()=>{
   const l=window.__lab;document.querySelector('#camera').click()
   l.reset();l.ballProbe(.405,.16,0,0)
   l.series(45,{x:.27,z:0})
   const n=l.snapshot().contacts.length
   for(let i=0;i<20&&l.snapshot().contacts.length===n;i++)l.series(1,{x:.27,z:0})
   l.view()
  })
  mkdirSync('captures/lab',{recursive:true})
  await page.screenshot({path:`captures/lab/outside-boot-${before?'before':'after'}.png`})
  await page.close()
 }
 writeFileSync('captures/lab/outside-boot.json',JSON.stringify(report,null,2))
 const summarize=x=>({...x,...Object.fromEntries(['right','left','runStraight'].map(key=>{
   const y=x[key];return [key,{...y,obs:y.obs.slice(0,2)}]}))})
 console.log(JSON.stringify({after:summarize(report.after),before:summarize(report.before),errors},null,2))
 if(process.env.TUNE!=='1'){
  const {after:a,before:b}=report
  for(const key of ['right','left']){
   const x=a[key],old=b[key]
   assert(x.obs.length>=5&&old.obs.length>=5)
   assert(x.obs.slice(1).every(t=>t.touch.toeIn>.54&&t.error<=.013&&t.ready.toeIn>.29))
   assert(x.obs.slice(1).reduce((sum,t)=>sum+t.early.toeIn,0)/Math.max(x.obs.length-1,1)>old.obs.slice(1).reduce((sum,t)=>sum+t.early.toeIn,0)/Math.max(old.obs.length-1,1)+.14)
   assert(Math.abs(x.offset-old.offset)<.025&&Math.abs(x.x-old.x)<.09)
   assert(x.grip===0)
  }
  assert(a.runStraight.surfaces.filter(x=>x==='outside').length>=2)
  assert(a.runStraight.speed>b.runStraight.speed-.12)
  assert(a.cuts.every(side=>side.filter(s=>s[0]==='inside').length>=2))
  assert.deepEqual(errors,[])
 }
}finally{await browser.close();await server.close()}
