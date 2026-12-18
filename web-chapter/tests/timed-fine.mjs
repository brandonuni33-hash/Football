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
  const l=window.__lab;const i=l.sample();l.series(1,{...i,x:.14,z:0});return {tap:i.fineTap,held:i.fine,active:l.snapshot().bodyFree}
 })
 report.scenarios=await page.evaluate(async()=>{
  const {fineCueWindow}=await import('/src/fine-phrasing.ts')
  const l=window.__lab
  function go(x=.13,z=0,more={}){
   l.series(1,{x,z,...more});return l.snapshot()
  }
  function timed(held=false){
   l.reset()
   const atPress=go(.13,0,{fineTap:true,fine:held})
   const trace=Array.from({length:158},()=>go(.13,0,{fine:held}))
   return {atPress:atPress.bodyFree,firstOff:trace.findIndex(t=>!t.bodyFree),end:trace.at(-1).bodyFree,touchesDuring:trace.filter(t=>t.bodyFree).at(-1).contacts.length}
  }
  l.reset()
  go(0,0,{fineTap:true,fine:true})
  const idle=Array.from({length:250},()=>go(0,0,{fine:true})).at(-1)
  const move=go(.13,0,{fine:true})
  const stop=go(.13,0,{fineTap:true,fine:true})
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
  return {timed:timed(),held:timed(true),idle:{active:idle.bodyFree,move:move.bodyFree,stop:stop.bodyFree,left:idle.fineLeft},outside,
   combos:[combo('correct'),combo('wrong'),combo('same'),combo('late'),combo('correct',8,-.16),combo('correct',8,.16)],
   window:[fineCueWindow(.25,.25),fineCueWindow(.90,.90)]}
 })
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/timed-fine.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify({report,errors},null,2))
 if(process.env.TUNE!=='1'){
  assert(report.realThumb.x>.04&&report.realThumb.x<.19&&report.realThumb.zone>.65&&report.realThumb.touches>0)
  assert(report.realTap.tap&&!report.realTap.held&&report.realTap.active)
  const r=report.scenarios
  for(const x of [r.timed,r.held])assert(x.atPress&&!x.end&&x.firstOff>=141&&x.firstOff<=145&&x.touchesDuring===0)
  assert(r.idle.active&&r.idle.move&&!r.idle.stop)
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
