import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const report={},errors=[]
try{
 for(const before of [false,true]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&conduite=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const tick=(input={},n=1)=>{l.series(n,{x:0,z:0,...input});const s=l.snapshot();return {x:s.ball.x,z:s.ball.z,vx:s.ball.vx,vz:s.ball.vz,p:s.p,events:s.contacts,collisions:l.limbContacts(),grip:s.gripNow,gap:s.gap}}
   const trace=(n,input)=>Array.from({length:n},()=>tick(input))
   const speed=p=>Math.hypot(p.vx,p.vz)
   const straight=(x,z=0)=>{l.reset();const a=trace(126,{x,z});return {gap:a.at(-1).gap,range:[Math.min(...a.slice(20).map(p=>p.gap)),Math.max(...a.slice(20).map(p=>p.gap))],distance:Math.hypot(a.at(-1).x-a[0].x,a.at(-1).z-a[0].z),firstMovement:a.findIndex(p=>speed(p)>.03),firstContact:a.findIndex(p=>p.collisions.length||p.events.length),touches:a.at(-1).events,grip:Math.max(...a.map(p=>p.grip))}}
   const instruments={}
   for(const strength of [.18,.27,.35,.47,.73])instruments[strength]=straight(strength)
   l.reset()
   const pass=trace(42,{x:.35})
   const n=pass.at(-1).events.length
   const cut=trace(50,{z:.35})
   const lastCut=cut.at(-1),first=cut.findIndex(p=>p.events.length>n)
   const beforeCut=pass.at(-1)
   l.reset(); const start=trace(40,{x:.35}).at(-1)
   const reverse=trace(38,{x:-.27})
   l.reset();l.ballProbe(.46,.19,1.3,0)
   const flee=trace(28,{x:-.27})
   l.reset();const sprint=trace(75,{x:.95,sprint:true}).at(-1)
   l.reset(); const fine=trace(60,{x:.27,fine:true}).at(-1)
   return {straight:instruments,cut:{first,touches:lastCut.events.slice(n),push:[lastCut.x-beforeCut.x,lastCut.z-beforeCut.z],player:[lastCut.p.x-beforeCut.p.x,lastCut.p.z-beforeCut.p.z],earlyPlayer:cut[7].p.z-beforeCut.p.z,atContact:cut[first]?{vx:cut[first].vx,vz:cut[first].vz}:null},
    reverse:{minVx:Math.min(...reverse.map(p=>p.vx)),minX:Math.min(...reverse.map(p=>p.x)),startX:start.x,newContacts:reverse.at(-1).events.length-start.events.length},
    flee:{minVx:Math.min(...flee.map(p=>p.vx)),touches:flee.at(-1).events.length,grip:Math.max(...flee.map(p=>p.grip))},
    sprint:{x:sprint.x,z:sprint.z,touches:sprint.events},fine:fine.events.length}
  })
  await page.close()
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/short-carry.json',JSON.stringify(report,null,2))
 const summarize=x=>({...x,straight:Object.fromEntries(Object.entries(x.straight).map(([k,v])=>[k,{...v,touches:v.touches.length}])),sprint:{x:x.sprint.x,z:x.sprint.z,touches:x.sprint.touches.length}})
 console.log(JSON.stringify({after:summarize(report.after),before:summarize(report.before),errors},null,2))
 if(process.env.TUNE!=='1'){
  const {after:a,before:b}=report
  const ordering=[.18,.27,.35,.47,.73].map(s=>Math.max(...a.straight[s].touches.map(e=>e.exit)))
  assert.deepEqual(ordering,[...ordering].sort((a,b)=>a-b),'increasing stick authorizes stronger touches')
  for(const strength of [.18,.27,.35]){
   const dr=a.straight[strength]
   assert(dr.touches.length>=2&&dr.firstMovement>=dr.firstContact&&dr.firstContact>=0,String(strength))
   assert(dr.range[1]<.53&&dr.grip===0,JSON.stringify(dr))
  }
  assert(a.straight[.73].gap>a.straight[.27].gap+.05)
  assert(b.straight[.27].firstMovement<b.straight[.27].firstContact)
  assert(a.cut.earlyPlayer>.025&&a.cut.first>=0&&a.cut.first<20&&a.cut.push[1]>.22&&a.cut.atContact.vz>Math.abs(a.cut.atContact.vx))
  assert(a.reverse.minVx>=-.015&&a.reverse.minX>=a.reverse.startX-.005)
  assert(a.flee.minVx>=-.015&&a.flee.touches===0&&a.flee.grip===0)
  assert(Math.abs(a.sprint.x-b.sprint.x)<.09)
  assert(a.sprint.touches.some(e=>e.surface==='outside'))
  assert.equal(a.sprint.touches.length,b.sprint.touches.length)
  for(const [i,t] of a.sprint.touches.entries())assert(Math.abs(t.exit-b.sprint.touches[i].exit)<1e-5)
  assert(a.fine===0)
  assert.deepEqual(errors,[])
 }
}finally{await browser.close();await server.close()}
