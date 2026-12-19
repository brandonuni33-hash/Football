import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const cases=[{m:.11,dir:1},{m:.15,dir:-1},{m:.19,dir:1},{m:.23,dir:-1}]
 const all=[]
 for(const mode of ['avant','corrigé']){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test&appuis-proches='+encodeURIComponent(mode)+(mode==='avant'?'&pied-fort=avant':'')+(process.env.STP_STRIDE==='1'&&mode!=='avant'?'&canal=candidate&pack=course-appuis':''))
  await p.waitForFunction(()=>window.__lab,null,{polling:100})
  const got=await p.evaluate(cases=>cases.map(({m,dir})=>{
   const a=window.__lab;a.reset()
   const analog=(x,z)=>({x,z,analogMovement:true})
   const n=180, inputs=Array.from({length:n},(_,i)=>{
    const angle=i<22?0:dir*(i-22)*(i<97?.079:.112)
    return analog(m*Math.cos(angle),m*Math.sin(angle))
   }).concat(Array.from({length:45},()=>analog(0,0)))
   const seq=a.turnAudit(inputs)
   let narrow=0, crossed=0,twist=0,gap=0,closest=Infinity,swing=0,rotation=0,worst=0
   for(let i=8;i<n;i++){
    const q=seq[i],r=seq[i-1]
    const c=Math.cos(q.yaw),s=Math.sin(q.yaw)
    const span=(q.feet[0][0]-q.feet[1][0])*c-(q.feet[0][2]-q.feet[1][2])*s
    if(span<.075)narrow++
    if(span<0)crossed++
    const pace=Math.abs(Math.atan2(Math.sin(q.yaw-r.yaw),Math.cos(q.yaw-r.yaw)))
    rotation+=pace
    if(span<closest)worst=i
    if(q.loadedSide===r.loadedSide&&q.loadedSide!==0)twist=Math.max(twist,pace)
    gap=Math.max(gap,q.gap)
    closest=Math.min(closest,span)
    swing=Math.max(swing,q.feet[0][1],q.feet[1][1])
   }
   const end=seq.at(-1),start=seq[n-1]
   return {m,dir,narrow,crossed,worst,turnTravel:+rotation.toFixed(2),closest:+closest.toFixed(3),twist:+(twist*180/Math.PI).toFixed(2),swing:+swing.toFixed(3),gap:+gap.toFixed(3),stoppingDrift:+Math.hypot(end.bx-start.bx,end.bz-start.bz).toFixed(3),finalGap:+end.gap.toFixed(3),touches:end.contact,carrier:end.carrier}
  }),cases)
  all.push(got)
  if(process.env.STP_PIVOT_SCREENSHOTS){
   const worst=mode==='avant'?got[2].worst:all[0][2].worst
   await p.locator('#camera').click()
   await p.evaluate(n=>{
    const a=window.__lab;a.reset()
    a.turnAudit(Array.from({length:n+1},(_,i)=>{
     const angle=i<22?0:(i-22)*(i<97?.079:.112)
     return {x:.19*Math.cos(angle),z:.19*Math.sin(angle),analogMovement:true}
    }))
    a.view()
   },worst)
   await p.screenshot({path:'/tmp/stp-pivot-'+mode+'.png'})
  }
  await p.close()
 }
 console.log(JSON.stringify({before:all[0],after:all[1]},null,2))
 if(process.env.STP_COMPARE_ONLY!=='1'){
  assert(all[1].every(x=>x.gap<.68&&x.touches>=7&&x.turnTravel>Math.PI&&x.carrier==='player'))
  assert(all[0].some(x=>x.crossed>10),'la comparaison reproduit le défaut filmé')
  assert(all[1].every(x=>x.crossed===0&&x.closest>.035&&x.twist<4&&x.stoppingDrift<.07))
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
