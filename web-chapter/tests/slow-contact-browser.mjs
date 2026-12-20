import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const out={}, preserved={}
try {
 for(const mode of ['origine','1']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&contact-fondation=0&contact-lent='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  out[mode]=await page.evaluate(()=>{
   const a=window.__lab, results=[]
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const force of [.11,.23,.33])for(const turn of [-1,1])for(const sharp of [false,true]) {
     a.reset();let count=0, contacts=[], max=0, trail=[]
     for(let i=0;i<120;i++){
      const direction=(sharp?(i>=24?Math.PI/2:0):Math.min(1.37,Math.max(0,i-24)*.039))*turn
      a.series(1,{x:force*Math.cos(direction),z:force*Math.sin(direction),analogMovement:true})
      const {gap,contacts:all,plan,support}=a.snapshot()
      const pose=a.continuityPose()
      if(all.length>count){
       a.view()
       contacts.push({i,foot:all.at(-1).side,surface:all.at(-1).surface,request:all.at(-1).bodyLateral,
        gap, visible:a.shoeClearance(),support, exit:all.at(-1).exit, trace:a.contactTrace()})
       count=all.length
      }
      if(i>=24){max=Math.max(gap,max);trail.push({i,gap,plan,support,trace:a.contactTrace(),yaw:pose.yaw})}
     }
     results.push({foot,force,turn,sharp,max,contacts,trail,failed:a.snapshot().failed,writes:a.snapshot().positionUpdates})
    }
   }
   return results
  })
  preserved[mode]=await page.evaluate(()=>{
   const a=window.__lab
   return [[{x:1,z:0,sprint:true},70],[{x:.18,z:0,fine:true},55],[{x:0,z:0},60]].map(([input,n])=>{
    a.reset();a.series(n,{...input,analogMovement:true})
    const s=a.snapshot()
    return [s.p,s.ball,s.contacts,s.positionUpdates,s.fine]
   })
  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 for(const [mode,results] of Object.entries(out)){
  console.log(mode,results.map(x=>[x.foot,x.force,x.turn,x.sharp,x.contacts.filter(e=>e.i>=24).map(y=>y.i+':'+y.surface[0]+y.foot).join(','),x.failed,+x.max.toFixed(2)]))
 }
 assert.deepEqual(preserved['1'],preserved.origine,'sprint, F1 et immobilité identiques')
 const after=out['1'],before=out.origine
 const hit=(r,e)=>r.contacts.filter(t=>t.i>=e)
 const weak=rows=>rows.reduce((n,r)=>n+hit(r,24).filter(t=>t.foot!==r.foot).length,0)
 const wrongEdge=rows=>rows.filter(r=>{
  const first=hit(r,r.sharp?24:34)[0]
  return !first||first.surface!==(r.turn===r.foot?'inside':'outside')
 }).length
 console.log({weak:[weak(before),weak(after)],wrongEdge:[wrongEdge(before),wrongEdge(after)]})
 assert(after.every(r=>r.writes===1&&r.failed===0&&hit(r,24).length>=3&&r.max<.45))
 assert(after.every(r=>hit(r,24).every(t=>t.foot===r.foot&&t.support===-t.foot)))
 assert(after.filter(r=>r.sharp).every(r=>hit(r,24)[0]?.surface===(r.turn===r.foot?'inside':'outside')))
 assert(weak(before)>weak(after)&&wrongEdge(after)<=wrongEdge(before))
 if(process.env.STP_CONTACT_OUT)await writeFile(process.env.STP_CONTACT_OUT,JSON.stringify(out))
} finally {await browser.close();await new Promise(r=>server.httpServer.close(r))}
