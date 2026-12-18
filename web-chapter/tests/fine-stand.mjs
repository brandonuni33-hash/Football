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
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&f1=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const frame=(x,z,fine=true)=>{
    l.series(1,{x,z,fine})
    const s=l.snapshot();const p=l.pose()
    const c=Math.cos(p.yaw),w=Math.sin(p.yaw)
    return {...s,stance:(p.feet[0][0]-p.feet[1][0])*c-(p.feet[0][2]-p.feet[1][2])*w,beat:p.beats,accent:p.fineAccent.weight}
   }
   function drill(strength,offset,stage=0){
    l.reset();l.ballProbe(.44,offset,0,0)
    const begin=l.snapshot()
    const trace=Array.from({length:135},(_,i)=>stage===0||i<45?frame(strength,0):stage===1?frame(0,strength):frame(-strength,0))
    const last=trace.at(-1),stable=trace.slice(60)
    const dist=(s)=>Math.hypot(s.ball.x-begin.ball.x,s.ball.z-begin.ball.z)
    const release=Array.from({length:30},()=>frame(strength,0,false))
    const a=stable.map(s=>s.stance).sort((a,b)=>a-b)
    return {travel:Math.max(...trace.map(dist)),ballDist:dist(last),minGap:Math.min(...trace.map(s=>s.gap)),maxGap:Math.max(...trace.map(s=>s.gap)),
     minAhead:Math.min(...trace.map(s=>s.ball.x-s.p.x)),width:a[Math.floor(a.length/2)],minWidth:Math.min(...a),maxWidth:Math.max(...a),positionUpdates:last.positionUpdates,
     p:{x:last.p.x-begin.p.x,z:last.p.z-begin.p.z},hold:last.fineStanding,owners:[...new Set(trace.map(s=>s.carrier))],
     micro:last.microNudges,contacts:last.contacts.length,accent:Math.max(...stable.map(x=>x.accent)),beat:last.beat,
     releaseAt:release.findIndex(s=>s.contacts.length>last.contacts.length),
     releaseTouches:release.at(-1).contacts.length-last.contacts.length,releaseOwner:release.at(-1).carrier}
   }
   const forward=Object.fromEntries([.16,.22,.33].flatMap(m=>[-.12,.02,.12].map(offset=>[`${m}/${offset}`,drill(m,offset)])))
   const sides=[drill(.22,.02,1),drill(.22,.02,2)]
   l.reset();l.ballProbe(1.38,.05,1.35,0)
   const loose=Array.from({length:75},()=>frame(.22,0))
   document.querySelector('#duel').click()
   const d=l.snapshot()
   l.ballProbe(d.duel.d.x-d.p.x,d.duel.d.z-d.p.z,0,0)
   const duel=Array.from({length:83},()=>frame(.16,0))
   document.querySelector('#duel').click()
   return {forward,sides,loose:{held:loose.some(s=>s.fineStanding>.02),contacts:loose.at(-1).contacts.length},
    duel:{steals:duel.at(-1).duel.steals,ownerAfterSteal:duel.find(x=>x.duel.carrying)?.carrier}}
  })
  await page.close()
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/fine-stand.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({report,errors},null,2))
 if(process.env.TUNE!=='1'){
  const {after:a,before:b}=report
  for(const [k,s] of Object.entries(a.forward)){
   assert(s.travel<.045&&s.micro===0&&s.contacts===0&&s.minAhead>.28&&s.minGap>.28&&s.width>.29&&s.minWidth>.22,k)
   assert(s.releaseAt>=0&&s.releaseAt<17&&s.releaseOwner==='player')
   assert(s.positionUpdates===1&&s.owners.length===1&&s.owners[0]==='player')
   assert(s.beat>=6)
  }
  assert(a.sides.every(s=>s.maxGap<.53&&s.travel<.08&&s.p.z>=-.05))
  assert(a.sides[0].p.z>.07&&a.sides[0].accent>.3)
  assert(!a.loose.held&&a.loose.contacts===0)
  assert(a.duel.steals>=1&&a.duel.ownerAfterSteal==='rival')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
