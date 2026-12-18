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
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test')
 await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
 const b=await page.locator('#move-joystick').boundingBox()
 const stick={id:1,x:Math.round(b.x+b.width*.5+b.width*.34*.15),y:Math.round(b.y+b.height*.5)}
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]})
 report.realThumb=await page.evaluate(()=>{
  const l=window.__lab; const i=l.sample();l.series(30,i);return {x:i.x,zone:l.snapshot().zoneControl,touches:l.snapshot().contacts.length}
 })
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
 await page.tap('[data-act=fine]')
 report.realTap=await page.evaluate(()=>{
  const l=window.__lab;const i=l.sample();l.advance(1,{...i,x:.14,z:0});l.advance(6,{x:.14,z:0});return {tap:i.fineTap,held:i.fine,active:l.snapshot().bodyFree,badge:document.querySelector('[data-act=fine]').dataset.remaining}
 })
 await page.screenshot({path:'/tmp/stp-fine-count.png'})
 report.scenarios=await page.evaluate(async()=>{
  const {fineCueWindow}=await import('/src/fine-phrasing.ts')
  const l=window.__lab
  function go(x=.13,z=0,more={}){
   l.series(1,{x,z,...more});return l.snapshot()
  }
  function timed(held=false,rate=4){
   l.tuning.fineSteps=rate
   l.reset()
   const atPress=go(.13,0,{fineTap:true,fine:held})
   const beat=l.pose().beats
   const trace=Array.from({length:158},()=>({...go(.13,0,{fine:held}),beats:l.pose().beats-beat}))
   const active=[atPress,...trace.filter(t=>t.bodyFree)]
   return {atPress:atPress.bodyFree,counts:[...new Set(active.map(a=>a.fineRemaining))],landings:trace.find(t=>!t.bodyFree).beats,firstOff:trace.findIndex(t=>!t.bodyFree),end:trace.at(-1).bodyFree,touchesDuring:trace.filter(t=>t.bodyFree).at(-1).contacts.length}
  }
  l.reset()
  go(0,0,{fineTap:true,fine:true})
  const idle=Array.from({length:250},()=>go(0,0,{fine:true})).at(-1)
  const move=go(.13,0,{fine:true})
  const stop=go(.13,0,{fineTap:true,fine:true})
  const stopUi=l.advance(6,{x:.13,z:0})
  const badgeAfterCancel=document.querySelector('[data-act=fine]').dataset.remaining??null
  const outside={}
  for(const tilt of [.05,.08,.13,.19,.28,.36]){
   l.reset();const end=Array.from({length:80},()=>go(tilt)).at(-1)
   outside[tilt]={active:end.zoneControl,gap:end.gap,contacts:end.contacts.length}
  }
  function combo(mode,spare=0,seed=.055){
   l.reset();l.ballProbe(.42,seed,0,0)
   for(let i=0;i<spare;i++)go(.13)
   const start=go(.13,0,{fineTap:true})
   const support=start.firstFineSupport
   let cue=null,cueAt=-1,phase
   for(let i=0;i<112;i++){
    const a=go(.13);phase=l.pose().fineAccent
    if(a.fineCue){cue=a;cueAt=i;break}
   }
   if(!cue)return {support,cueAt,phase}
   if(mode==='late')for(let i=0;i<23;i++)go(.13)
   const direction=mode==='wrong'?-support:support
   const after=[]
   for(let i=0;i<45;i++)after.push(mode==='same'?go(.13):go(.13,.185*direction))
   const burst=after.find(s=>s.fineBurst)
   const post=after.at(-1)
   return {support,cueAt,phase,initial:cue.contacts.length,exitAt:after.findIndex(s=>!s.bodyFree),boostAt:after.findIndex(s=>s.fineBurst),exits:post.fineExits,
    power:burst?.contacts.at(-1)?.exit,boostSpeed:burst?Math.hypot(burst.p.vx,burst.p.vz):null,startsWithTouch:!!burst&&burst.contacts.length>cue.contacts.length}
  }
  const walk={}
  for(const a of [.64,.54,.47,.39,.31,.24,.19,.13,.085,.05]){
   l.reset()
   const t=Array.from({length:240},()=>go(a))
   const end=t.at(-1), w=t.slice(45)
   walk[a]={touches:end.contacts.length,failed:end.failed,max:Math.max(...w.map(t=>t.gap)),min:Math.min(...w.map(t=>t.gap)),mean:w.reduce((s,t)=>s+t.gap,0)/w.length,owners:[...new Set(w.map(t=>t.carrier))]}
  }
  const slowCadence=timed(false,3)
  return {walk,slowCadence,timed:timed(),held:timed(true),idle:{active:idle.bodyFree,move:move.bodyFree,stop:stop.bodyFree,stopUi:stopUi.bodyFree,badgeAfterCancel,left:idle.fineLeft},outside,
   combos:[combo('correct'),combo('wrong'),combo('same'),combo('late'),combo('correct',8,-.16),combo('correct',8,.16)],
   window:[fineCueWindow(.25,.25),fineCueWindow(.90,.90)]}
 })
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/timed-fine.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({report,errors},null,2))
 if(process.env.TUNE!=='1'){
  assert(report.realThumb.x>.04&&report.realThumb.x<.19&&report.realThumb.zone>.65&&report.realThumb.touches>0)
  assert(report.realTap.tap&&!report.realTap.held&&report.realTap.active&&report.realTap.badge==='4')
  const r=report.scenarios
  for(const x of [r.timed,r.held,r.slowCadence]){
   assert(x.atPress&&!x.end&&x.touchesDuring===0,x)
   assert.deepEqual(x.counts,[4,3,2,1])
   assert.equal(x.landings,4)
  }
  assert(r.timed.firstOff>=52&&r.timed.firstOff<=64)
  assert(r.slowCadence.firstOff>=69&&r.slowCadence.firstOff<=84)
  for(const m of [.05,.085,.13,.19,.24,.31,.39,.47]){
   const w=r.walk[m]
   assert(w.touches>0&&w.touches<=16&&w.max<.52&&w.failed<2,JSON.stringify([m,w]))
   assert.deepEqual(w.owners,['player'])
  }
  assert(r.idle.active&&r.idle.move&&!r.idle.stop&&!r.idle.stopUi&&r.idle.badgeAfterCancel===null)
  for(const m of [.05,.08,.13,.19])assert(r.outside[m].active>.25&&r.outside[m].contacts>0&&r.outside[m].gap<.49)
  assert(r.outside[.28].active===0&&r.outside[.36].active===0)
  assert(r.window[0]<r.window[1])
  assert(r.combos[0].phase.side===-r.combos[0].support&&r.combos[0].startsWithTouch&&r.combos[0].exits===1)
  assert(r.combos[0].boostSpeed<1.6)
  assert(r.combos.slice(1,4).every(x=>x.exits===0))
  assert(r.combos.slice(4).every(x=>x.exits===1&&x.startsWithTouch&&x.power<=.841))
  assert.deepEqual(r.combos.slice(4).map(x=>[x.support,x.phase.side,x.phase.group]),[[-1,1,3],[1,-1,4]])
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
