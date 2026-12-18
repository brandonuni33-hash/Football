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
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&possession=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const frame=(x,z=0,extra={})=>{l.series(1,{x,z,...extra});return l.snapshot()}
   const speed=s=>Math.hypot(s.ball.vx,s.ball.vz)
   const range=(trace)=>({max:Math.max(...trace.map(s=>s.gap)),last:trace.at(-1).gap,
    mean:trace.reduce((a,s)=>a+s.gap,0)/trace.length,
    owners:[...new Set(trace.map(s=>s.carrier))],touches:trace.at(-1).contacts.length,
    positionUpdates:trace.at(-1).positionUpdates, failed:trace.at(-1).failed})
   const retain=(m,dir,rotation=Math.PI*2)=>{
    l.reset();l.ballProbe(.37,.145,0,0)
    for(let i=0;i<30;i++)frame(m)
    const trace=[]
    for(let i=0;i<180;i++){
     const a=dir*(i+1)/180*rotation
     trace.push(frame(m*Math.cos(a),m*Math.sin(a)))
    }
    return range(trace)
   }
   const first={}
   for(const strength of [.13,.18,.27])for(const offset of [-.22,-.08,.04,.22]){
    l.reset();l.ballProbe(.405,offset,0,0)
    const trace=Array.from({length:40},()=>{const s=frame(strength);return {...s,physical:l.limbContacts().length}})
    first[`${strength}/${offset}`]={movement:trace.findIndex(s=>speed(s)>.03),firstHit:trace.findIndex(s=>s.contacts.length),
     firstContact:trace.findIndex(s=>s.contacts.length||s.physical),...range(trace)}
   }
   const turns={}
   for(const strength of [.055,.09,.13,.18,.214])for(const dir of [-1,1])turns[`${strength}/${dir}`]=retain(strength,dir)
   l.reset()
   for(let i=0;i<36;i++)frame(.18)
   const zig=[]
   for(let i=0;i<110;i++)zig.push(frame([-.18,0,.18,0][Math.floor(i/14)%4], [0,-.18,0,.18][Math.floor(i/14)%4]))
   l.reset()
   const outside=Array.from({length:96},()=>frame(.55))
   l.reset()
   const rupture=[...Array.from({length:60},()=>frame(.18)),...Array.from({length:26},()=>frame(.73))]
   l.reset();l.ballProbe(1.4,.15,1.3,0)
   const loose=Array.from({length:30},()=>frame(.18))
   l.reset();const f1=Array.from({length:32},()=>frame(.18,0,{fine:true}))
   const finesseContacts=[]
   for(const strength of [.18,.27,.325])for(const offset of [-.135,.02,.135]){
    l.reset();l.ballProbe(.24,offset,0,0)
    const trace=Array.from({length:78},()=>frame(strength,0,{fine:true}))
    finesseContacts.push({strength,offset,...range(trace),little:trace.at(-1).microNudges,
     delta:Math.max(...trace.map(x=>x.lastMicroNudge)),travel:Math.hypot(trace.at(-1).ball.x+9-.24,trace.at(-1).ball.z-offset)})
   }
   const rhythms=[4,3].map(hz=>{
    const control=document.querySelector('#tune-fineSteps')
    control.value=hz;control.dispatchEvent(new Event('input',{bubbles:true}))
    l.reset();l.ballProbe(2,0,0,0)
    for(let i=0;i<32;i++)frame(0,0,{fine:true})
    const begin=l.pose().beats
    for(let i=0;i<180;i++)frame(0,0,{fine:true})
    return l.pose().beats-begin
   })
   const phrases=[-1,1].map(turn=>{
    const ctrl=document.querySelector('#tune-fineSteps');ctrl.value=4;ctrl.dispatchEvent(new Event('input',{bubbles:true}))
    l.reset();l.ballProbe(2,0,0,0)
    const pulses=[];let prior=0,peak=0,group=0,sign=0
    for(let i=0;i<190;i++){
     frame(0,turn*.19,{fine:true})
     const pose=l.pose(),accent=pose.fineAccent
     peak=Math.max(peak,accent.weight)
     if(accent.group){group=accent.group;sign=accent.side}
     if(accent.pulses!==prior){pulses.push(pose.beats);prior=accent.pulses}
    }
    const last=l.snapshot()
    return {turn,group,sign,pulses,peak,touches:last.contacts.length}
   })
   // In test mode the fixture can put a loose ball in the defender's lane.
   document.querySelector('#duel').click()
   const d=l.snapshot()
   l.ballProbe(d.duel.d.x-d.p.x,d.duel.d.z-d.p.z,0,0)
   const duel=Array.from({length:83},()=>frame(.16))
   const result={first,turns,zig:range(zig),outside:range(outside),rupture:range(rupture.slice(60)),
    loose:range(loose),f1:range(f1),finesseContacts,rhythms,phrases,duel:{steals:duel.at(-1).duel.steals,ownerAfterSteal:duel.find(x=>x.duel.carrying)?.carrier,
     controlledAfterSteal:duel.filter(x=>x.duel.carrying).some(x=>x.zoneControl>.1)}}
   document.querySelector('#duel').click()
   return result
  })
  await page.close()
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/near-possession.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({report,errors},null,2))
 const {after:a,before:b}=report
 for(const x of Object.values(a.first))assert(x.firstHit>=0&&x.firstHit<=5&&x.movement>=x.firstContact&&x.failed===0)
 for(const [k,x] of Object.entries(a.turns)){
  assert(x.max<.53&&x.owners.length===1&&x.owners[0]==='player'&&x.positionUpdates===1&&x.failed===0,k)
  if(Number(k.split('/')[0])>=.13)assert(x.mean<b.turns[k].mean)
 }
 assert(a.zig.max<.49&&a.zig.owners.every(o=>o==='player'))
 assert.deepEqual({...a.outside,owners:[]},{...b.outside,owners:[]})
 assert.deepEqual(a.loose.owners,[null])
 assert(a.loose.touches===0&&a.loose.positionUpdates===1&&a.f1.touches===0)
 assert(a.finesseContacts.every(x=>x.touches===0&&x.positionUpdates===1&&x.delta<=.245001))
 assert(a.finesseContacts.every(x=>x.little===0),'holding Toucher fin never enables the previous active boot nudge')
 assert(a.rhythms[0]>=11&&a.rhythms[0]<=13&&a.rhythms[1]>=8&&a.rhythms[1]<=10)
 assert.equal(a.phrases[0].group,3)
 assert.equal(a.phrases[1].group,4)
 for(const x of a.phrases){
  assert(x.sign===-x.turn&&x.peak>.38&&x.pulses.length>=2&&x.touches===0)
  assert(x.pulses.slice(1).every((p,i)=>p-x.pulses[i]===x.group))
 }
 assert(a.duel.steals>=1&&a.duel.ownerAfterSteal==='rival'&&!a.duel.controlledAfterSteal)
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
