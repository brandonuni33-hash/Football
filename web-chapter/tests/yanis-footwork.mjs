import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const url=server.resolvedUrls.local[0]+'lab.html?test'
 const all={}
 for(const [name,query] of [['v15','&yanis=v1.5'],['v16','']]){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[name]=await page.evaluate(()=>{
   const l=window.__lab
   const cmd=(a,m)=>({x:Math.sin(a)*m,z:Math.cos(a)*m,fine:true})
   const arc=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
   const rec=()=>{const p=l.pose(),s=l.snapshot(),f=l.visibleLegs()
    const c=Math.cos(p.yaw),t=Math.sin(p.yaw)
    const span=a=>(a[0][0]-a[1][0])*c-(a[0][2]-a[1][2])*t
    return {ankle:span(f.ankles),knee:span(f.knees),lift:Math.abs(f.ankles[0][1]-f.ankles[1][1]),
      pose:p,s,finite:f.ankles.concat(f.knees).flat().every(Number.isFinite)}
   }
   const frames=(input,n)=>Array.from({length:n},()=>{l.series(1,input);return rec()})
   const cases=[]
   const start=Math.PI/2
   for(const mag of [.16,.23,.33,.41])for(const delta of [45,90,135,175,-45,-90,-135,-175])for(const withBall of [false,true]){
    l.reset()
    if(!withBall)l.ballProbe(0,6.45,0,0)
    // Break the phase pairing: alternate entry lengths per side and angle.
    l.series(23+(Math.abs(delta)+Number(delta<0)*11)%13,cmd(start,mag))
    const turn=start+delta*Math.PI/180
    const a=frames(cmd(turn,mag),55)
    const idle=frames(cmd(0,0),17)
    cases.push({
     mag,delta,withBall,ankleCross:a.filter(x=>x.ankle<-.01).length,
     kneeCross:a.filter(x=>x.knee<-.006).length,shallow:a.filter(x=>x.ankle<.07).length,minAnkle:Math.min(...a.map(x=>x.ankle)),
     minKnee:Math.min(...a.map(x=>x.knee)),remaining:arc(a.at(-1).pose.yaw,turn),
     idleSpan:idle.at(-1).ankle,latestHit:idle.at(-1).s.contacts.length,
     travel:Math.hypot(a.at(-1).s.p.x-a[0].s.p.x,a.at(-1).s.p.z-a[0].s.p.z),
     maxLift:Math.max(...a.map(x=>x.lift)),finite:a.every(x=>x.finite),
    })
   }
   const circles=[]
   for(const mag of [.20,.30,.40])for(const sign of [-1,1]){
    l.reset();l.ballProbe(0,6.45,0,0)
    l.series(28,cmd(start,mag));const a=[]
    for(let i=0;i<122;i++){l.series(1,cmd(start+sign*i*Math.PI*2/92,mag));a.push(rec())}
    circles.push({mag,sign,cross:a.filter(x=>x.ankle<-.01).length,
     kneeCross:a.filter(x=>x.knee<-.006).length,shallow:a.filter(x=>x.ankle<.07).length,minAnkle:Math.min(...a.map(x=>x.ankle)),end:a.at(-1).ankle,
     finite:a.every(x=>x.finite)})
   }
   l.reset()
   frames(cmd(start,.43),24)
   const hold=frames(cmd(start+.43,.25),21)
   const release=frames({x:.67,z:0,fine:false},70)
   return {cases,circles,rig:document.querySelector('#lab-world').dataset.rig,
    held:hold.at(-1).s.contacts.length-hold[0].s.contacts.length,resume:release.at(-1).s.contacts.length-hold.at(-1).s.contacts.length,
    render:l.graphics()}
  })
 }
 const stat=x=>({
  crossed:x.cases.reduce((a,b)=>a+b.ankleCross,0),knees:x.cases.reduce((a,b)=>a+b.kneeCross,0),
  casesCrossed:x.cases.filter(x=>x.ankleCross).length, cases:x.cases.length,
  circles:x.circles.reduce((a,b)=>a+b.cross,0),circleKnees:x.circles.reduce((a,b)=>a+b.kneeCross,0),
  worst:x.cases.reduce((a,b)=>Math.min(a,b.minAnkle),1),
  near:x.cases.filter(c=>c.minAnkle<.07).length,nearFrames:x.cases.reduce((a,b)=>a+b.shallow,0),
  held:x.held,resume:x.resume,rig:x.rig,render:x.render,
  largestResidual:Math.max(...x.cases.map(c=>c.remaining)),trouble:x.cases.filter(x=>x.ankleCross||x.remaining>.64).slice(0,16),
 })
 const stats={v15:stat(all.v15),v16:stat(all.v16)}
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/yanis-v16-tests.json',JSON.stringify({stats,all,err}))
 await page.evaluate(()=>{const l=window.__lab;l.reset();document.querySelector('#camera').click();l.advance(27,{x:.26,z:0,fine:true});l.advance(20,{x:-.19,z:.16,fine:true})})
 await page.screenshot({path:'captures/lab/yanis-v16-pivot.png'})
 await page.evaluate(()=>{const l=window.__lab;l.reset();l.advance(28,{x:.27,z:0,fine:true})})
 await page.screenshot({path:'captures/lab/yanis-v16-step.png'})
 console.log(JSON.stringify({stats,err},null,2))
 if(process.env.TUNE!=='1'){
  const n=stats.v16,b=stats.v15
  assert.equal(n.rig,'stp-humanoid-v1')
  assert(n.crossed===0&&n.circles===0&&n.knees===0)
  assert(n.near<b.near*.5&&n.nearFrames<b.nearFrames*.5,'fewer tight contacts between feet')
  assert(n.worst>=-.008,'no sustained anatomical crossover in this sweep')
  assert(n.largestResidual<.64,'the body can finish the turn rather than lock')
  assert(all.v16.cases.every(c=>c.travel>.08&&c.latestHit===0&&c.finite))
  assert(all.v16.circles.every(c=>c.finite))
  assert(n.held===0&&n.resume>0)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
