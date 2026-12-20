import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const series={}
 for(const mode of ['origine','franche','longue']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&touche='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  series[mode]=await page.evaluate(()=>{
   const a=window.__lab, runs=[]
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const force of [.11,.23,.33,.47])for(const turn of [-1,0,1]){
     a.reset();let count=0,current=null,start=null,theTurn=null,maxGap=0,loss=0
     for(let i=0;i<140;i++){
      const angle=Math.min(Math.PI/2,Math.max(0,i-34)*.054)*turn
      a.series(1,{x:force*Math.cos(angle),z:force*Math.sin(angle),analogMovement:true})
      const s=a.snapshot()
      const newHit=s.contacts.length>count
      if(current&&!newHit&&i-current.i<=10){
       current.ticks=i-current.i
       current.roll=Math.hypot(s.ball.x-current.x,s.ball.z-current.z)
      }
      if(newHit){
       const e=s.contacts.at(-1)
       current={i,x:s.ball.x,z:s.ball.z,v:e.exit,roll:0,ticks:0,foot:e.side}
       if(!start)start=current
       if(i>=34&&!theTurn)theTurn=current
       count=s.contacts.length
      }
      maxGap=Math.max(maxGap,s.gap);loss+=s.carrier!=='player'?1:0
     }
     runs.push({foot,force,turn,start,theTurn,maxGap,loss,contacts:count,failed:a.snapshot().failed,writes:a.snapshot().positionUpdates})
    }
   }
   const protectedCases=[[{x:1,z:0,sprint:true},70],[{x:.18,z:0,fine:true},55],[{x:0,z:0},60]].map(([input,n])=>{
    a.reset();a.series(n,{...input,analogMovement:true})
    const s=a.snapshot()
    return [s.p,s.ball,s.contacts,s.positionUpdates,s.fine]
   })
   return {runs,protectedCases}
  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 const median=x=>{const y=x.toSorted((a,b)=>a-b);return (y[Math.floor((y.length-1)/2)]+y[Math.ceil((y.length-1)/2)])/2}
 for(const [mode,{runs,protectedCases}] of Object.entries(series)){
  const ref=series.origine.runs
  const starts=runs.flatMap((r,i)=>r.start?.ticks===10&&ref[i].start?.ticks===10?[r.start.roll-ref[i].start.roll]:[])
  const turns=runs.flatMap((r,i)=>r.turn&&r.theTurn?.ticks===10&&ref[i].theTurn?.ticks===10?[r.theTurn.roll-ref[i].theTurn.roll]:[])
  console.log(mode,JSON.stringify({n:runs.length,gainStart:median(starts),nStart:starts.length,gainTurn:median(turns),nTurn:turns.length,max:Math.max(...runs.map(r=>r.maxGap)),fail:runs.reduce((a,r)=>a+r.failed,0),loss:runs.reduce((a,r)=>a+r.loss,0),touches:runs.reduce((a,r)=>a+r.contacts,0),starts,turns}))
  if(mode==='franche'){
   assert(starts.length===24&&median(starts)>.05&&median(starts)<.10)
   assert(turns.length>=10&&median(turns)>.05&&median(turns)<.10)
   assert(runs.every(r=>r.loss===0&&r.maxGap<.53))
   assert(runs.reduce((a,r)=>a+r.failed,0)<=ref.reduce((a,r)=>a+r.failed,0))
  }
  assert.deepEqual(protectedCases,series.origine.protectedCases)
  assert(runs.every(r=>r.writes===1))
 }
 if(process.env.STP_DOSE_JSON){
  const {writeFile}=await import('node:fs/promises')
  await writeFile(process.env.STP_DOSE_JSON,JSON.stringify(series))
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
