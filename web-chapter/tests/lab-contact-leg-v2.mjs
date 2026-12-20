import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const results={}
 for(const mode of ['avant','1']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&contact-v2='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  results[mode]=await page.evaluate(()=>{
   const a=window.__lab,out=[]
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const force of [.33,.47,.60,.71])for(const direction of [1,-1]){
     a.reset()
     // Rebuilt from the mobile video: swing to the right, briefly reverse,
     // sweep down and sideways, return upward, and end with a slow restart.
     // Relative direction/magnitude only, not a claim of exact touch values.
     const keys=[[0,1,0],[24,1,0],[29,-.48,.21],[41,.81,.19],[53,1,.59],[62,.38,.84],[70,.73,1],[78,-.19,.55],[90,1,-.38],[99,.24,-1],[112,.79,.34],[125,.30,.15],[144,0,0],[156,.47,0]]
     let key=0,depth=0,shin=0,count=0,weak=0,strong=0,log=[]
     for(let i=0;i<172;i++){
      while(key+1<keys.length&&keys[key+1][0]<=i)key++
      const k=keys[key],n=keys[key+1]??k,t=k===n?0:(i-k[0])/(n[0]-k[0])
      const x=(k[1]+(n[1]-k[1])*t)*force,z=(k[2]+(n[2]-k[2])*t)*force*direction
      a.series(1,{x,z,analogMovement:true})
      depth=Math.max(depth,a.ballDepth())
      if(i%4===0&&a.visibleLegDepth){a.view();shin=Math.max(shin,a.visibleLegDepth())}
      const s=a.snapshot()
      if(s.contacts.length===count)continue
      count=s.contacts.length;const e=s.contacts.at(-1)
      if(i>=24){log.push([i,e.side,e.surface,Math.round(e.speed*100),s.support]);if(e.side!==foot)weak++;else strong++}
     }
     out.push({foot,force,direction,weak,strong,depth,shin,log,failed:a.snapshot().failed,writes:a.snapshot().positionUpdates})
    }
   }
   return out
  })
  if(process.env.STP_AIR_LEGS==='1')results[mode+'-air']=await page.evaluate(()=>{
   const a=window.__lab, data=[]
   for(const height of [.25,.38,.52])for(const side of [-1,1])for(const pace of [1.4,6.5]){
    a.reset()
    a.series(10,{x:0,z:0})
    a.ballProbe(.04,side*.54,0,-side*pace,height,.12)
    let visible=0,physical=0
    for(let i=0;i<32;i++){
     a.series(1,{x:.18,z:0,analogMovement:true});a.view()
     physical=Math.max(physical,a.ballDepth());visible=Math.max(visible,a.visibleLegDepth())
    }
    data.push({height,side,pace,visible,physical})
   }
   return data
  })
  await page.close()
 }
 for(const [mode,rows] of Object.entries(results)){
  console.log(mode,JSON.stringify(rows),{weak:rows.reduce((a,r)=>a+(r.weak??0),0),physical:Math.max(...rows.map(r=>r.depth??r.physical)),visible:Math.max(...rows.map(r=>r.shin??r.visible))})
 }
 if(process.env.STP_COMPARE_ONLY!=='1'){
  assert(results['1'].every(r=>r.writes===1&&r.strong>0))
  const weak=rows=>rows.reduce((a,r)=>a+(r.weak??0),0)
  assert(weak(results['1'])<weak(results.avant))
  assert(results['1'].filter(r=>r.force<=.60).every(r=>r.weak===0))
  assert(Math.max(...results['1'].map(r=>r.depth))<.006)
  assert(Math.max(...results['1'].map(r=>r.depth))<Math.max(...results.avant.map(r=>r.depth)))
  if(results['1-air'])for(const measurement of ['physical','visible']){
   const max=rows=>Math.max(...rows.map(r=>r[measurement]))
   assert(max(results['1-air'])<max(results['avant-air']),measurement)
  }
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
