import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

const oldRoot=process.env.STP_REFERENCE_CHECKOUT
const current=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
const old=oldRoot?await createServer({root:oldRoot,server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[oldRoot,process.cwd()]}},logLevel:'error'}):undefined
await current.listen();await old?.listen()
const ex=await binary.executablePath()
const browser=await chromium.launch({executablePath:ex,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']})
const stages=['normal','no-webgl','no-scene','no-tick','no-rapier','proxy','no-ik','no-anim','no-soles','no-colliders','no-hud','no-input','no-dribble']
const stageTime=+(process.env.STP_STAGE_SECONDS??6)
const sustained=+(process.env.STP_SUSTAINED_SECONDS??600)
const longOnly=process.env.STP_LONG_ONLY==='1'
const output=process.env.STP_PROFILE_OUTPUT??'/tmp/stp-profile-metrics.json'
const data={environment:'Headless Chromium, SwiftShader, 750x342 emulation viewport; real wall clock, not a physical iPhone',results:[]}
const save=()=>writeFileSync(output,JSON.stringify(data,null,2))
async function run(server,name,seconds,mode,allocations=false){
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const faults=[]
 page.on('pageerror',e=>faults.push(String(e)))
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  const data={raf:[],frame:[],cpu:[]}
  let on=false,lastRaf=0,lastDraw=0,lastSeen=0
  window.requestAnimationFrame=f=>raf(now=>{
   const at=performance.now()
   f(now)
   if(!on)return
   if(lastRaf&&now>lastRaf)data.raf.push(now-lastRaf)
   lastRaf=now
   const frame=window.__renderTrace?.at(-1)?.at??0
   if(frame>lastSeen){
    if(lastDraw)data.frame.push(frame-lastDraw)
    lastDraw=lastSeen=frame
   }
   data.cpu.push(performance.now()-at)
  })
  window.runBenchmark=(sec)=>{
   lastRaf=lastDraw=lastSeen=0
   data.raf.length=data.frame.length=data.cpu.length=0
   on=true
   const keyboard=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}))
   const cmds=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp']
   let phase=0,key=cmds[0]
   window.__lab.reset()
   keyboard('keydown',key)
   // Repeat exactly the same 8-second route in each version and mode.
   const id=setInterval(()=>{
    keyboard('keyup',key);keyboard('keyup','ShiftLeft')
    phase++
    if(phase%8===0)window.__lab.reset()
    key=cmds[Math.floor(phase/2)%cmds.length]
    keyboard('keydown',key)
    if(phase%8===5||phase%8===6)keyboard('keydown','ShiftLeft')
   },1000)
   return new Promise(resolve=>setTimeout(()=>{
    clearInterval(id);keyboard('keyup',key);keyboard('keyup','ShiftLeft');on=false
    const calc=xs=>{
     if(!xs.length)return null
     const sorted=[...xs].sort((a,b)=>a-b)
     const mean=xs.reduce((a,b)=>a+b,0)/xs.length
     const p=q=>sorted[Math.ceil(q*xs.length)-1]
     const tail=sorted.slice(-Math.max(1,Math.ceil(xs.length*.01)))
     return {count:xs.length,fps:1000/mean,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),low1Fps:1000/(tail.reduce((a,b)=>a+b,0)/tail.length)}
    }
    resolve({callback:calc(data.raf),display:calc(data.frame),cpu:calc(data.cpu)})
   },sec*1000))
  }
 })
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test&trace'+(name==='historical'?'':name==='single-control'?'&profil=1&commandes=simples':'&profil=1'))
 await page.waitForFunction(()=>window.__lab&&window.__renderTrace?.length>5&&(window.__lab.pose().astra||document.querySelector('#lab-world')?.dataset.actor==='proxy'),null,{polling:100})
 // Same fixed quality and therefore same drawing buffer; no resolution feedback.
 await page.locator('#quality').click();await page.locator('#quality').click()
 const before=await page.evaluate(()=>window.__lab.graphics())
 if(name!=='historical')await page.evaluate(([sec,mode])=>window.__profile.begin(sec,mode),[seconds,mode])
 const cdp=allocations?await page.context().newCDPSession(page):null
 if(cdp)await cdp.send('HeapProfiler.startSampling',{samplingInterval:32768,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true})
 const report=await page.evaluate(sec=>window.runBenchmark(sec),seconds)
 let heapSampling=null
 if(cdp){
  const {profile}=await cdp.send('HeapProfiler.stopSampling')
  const sources=[]
  const visit=(node)=>{
   if(node.selfSize>0){
    const {functionName,url,lineNumber}=node.callFrame
    sources.push({functionName,url,lineNumber:lineNumber+1,sampledBytes:node.selfSize})
   }
   for(const c of node.children??[])visit(c)
  }
  visit(profile.head)
  heapSampling=sources.sort((a,b)=>b.sampledBytes-a.sampledBytes).slice(0,20)
 }
 const detailed=name==='historical'?null:await page.evaluate(()=>window.__profile.read())
 assert.deepEqual(faults,[])
 await page.close()
 const row={name,seconds,mode,...report,detailed,heapSampling,graphics:before}
 data.results.push(row);save()
 console.log(JSON.stringify({name,seconds,mode,fps:report.display?.fps??null,p95:report.display?.p95Ms??null,raf:report.callback?.fps??null}))
}
try{
 if(process.env.STP_COMPARE_CONTROLS==='1'){
  for(const name of ['single-control','dual-control','dual-control','single-control'])await run(current,name,8,'normal')
 }else if(!longOnly){
  if(old)await run(old,'historical',Math.max(15,stageTime),'normal')
  if(process.env.STP_BASELINE_ONLY!=='1')for(const mode of stages)await run(current,'current',mode==='normal'?Math.max(15,stageTime):stageTime,mode)
 }
 if(process.env.STP_ALLOC==='1')await run(current,'current-allocations',20,'normal',true)
 if(sustained>0)await run(current,'current-sustained',sustained,'normal')
}finally{await browser.close();await current.close();await old?.close()}
