import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]+'lab.html'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const profile={...devices['iPhone 13 landscape'],deviceScaleFactor:1}
const capture=process.env.STP_MASTERY_CAPTURE
const modes=['reference','directe','options']
const results={},untouched={}
const ready=p=>p.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100,timeout:18000})
try{
 if(capture)await mkdir(capture,{recursive:true})
 for(const mode of modes){
  const p=await browser.newPage(profile);const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'?test&maitrise='+mode)
  await ready(p)
  results[mode]=await p.evaluate(()=>{
   const l=window.__lab; const cases=[]
   for(const foot of [-1,1]){
    if(l.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const stick of [.09,.18,.24,.33]){
     for(const [delta,deg,stop] of [[1,-90,0],[3,45,0],[8,90,0],[3,-135,12],[8,0,0]]){
      l.reset()
      let s, init, first=-1,from=0, next=-1,nextError=null, turn3=-1,streak=0, free=0, peak=0, peakPen=0, sample6=0,sample12=0
      let nearestOption=-1
      const angle=Math.PI*deg/180,x=Math.cos(angle),z=Math.sin(angle)
      const curve=[]
      for(let i=0;i<118;i++){
       let ux=stick,uz=0
       if(first>=0&&i>=first+delta){
        const dt=i-first-delta
        ux=dt<stop?0:x*stick;uz=dt<stop?0:z*stick
        if(dt===stop){init={x:s.p.x,z:s.p.z};from=s.contacts.length}
       }
       l.series(1,{x:ux,z:uz,analogMovement:true})
       s=l.snapshot();peak=Math.max(peak,s.gap);free+=Number(s.carrier!=='player')
       peakPen=Math.max(peakPen,l.ballDepth())
       if(first<0&&s.contacts.length){first=i;nearestOption=l.masteryRead().last?.count??-1}
       if(init){
        const dt=i-first-delta-stop
        const progress=(s.p.x-init.x)*x+(s.p.z-init.z)*z
        const forward=s.p.vx*x+s.p.vz*z
        const side=s.p.vx*z-s.p.vz*x
        if(dt===5)sample6=progress
        if(dt===11)sample12=progress
        if(forward>.065&&Math.abs(side)<forward*.90)streak++
        else streak=0
        if(streak===3&&turn3<0)turn3=dt-2
        if(next<0&&s.contacts.length>from){
         next=dt
         const release=s.contacts.at(-1)?.exitDir
         if(release)nextError=Math.acos(Math.max(-1,Math.min(1,release.x*x+release.z*z)))*180/Math.PI
        }
        if(dt<=13)curve.push([progress,s.gap,forward])
       }
      }
      const j=l.contactJournal().filter(e=>e.kind==='touch')
      cases.push({foot,stick,deg,delta,stop,first,next,nextError,turn3,free,peak,peakPen,sample6,sample12,nearestOption,
       failed:s.failed,count:s.contacts.length,journalCount:j.length,assisted:l.continuityPose().impulses,
       doubleTicks:j.length-new Set(j.map(e=>e.tick)).size,updates:s.positionUpdates,curve})
     }
    }
   }
   return cases
  })
  untouched[mode]=await p.evaluate(()=>{
   const a=window.__lab, xs=[]
   for(const [name,input] of [['sprint',{x:1,z:0,sprint:true,analogMovement:true}],['touché fin',{x:.15,z:0,fine:true,analogMovement:true}]]){
    a.reset()
    xs.push({name,frames:a.series(90,input),state:a.snapshot().contacts,applied:a.masteryRead().touches})
   }
   return xs
  })
  assert(untouched[mode].every(s=>s.applied===0),'assist is scoped away from F1 and sprint')
  if(mode!=='reference')assert.deepEqual(untouched[mode],untouched.reference,'unchanged F1 and sprint fixtures')
  assert.deepEqual(errors,[])
  for(const r of results[mode]){
   assert.equal(r.doubleTicks,0)
   assert.equal(r.journalCount,r.assisted)
   assert.equal(r.updates,1)
  }
  await p.close()
 }
 if(process.env.STP_MASTERY_OUT)await writeFile(process.env.STP_MASTERY_OUT,JSON.stringify(results,null,2))
 for(const m of modes){const a=results[m];console.log(m,a.length,'replays',a.reduce((n,r)=>n+r.free,0),'ticks hors possession',a.reduce((n,r)=>n+r.failed,0),'expirations')}
 if(capture){
  const p=await browser.newPage(profile);const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.addInitScript(()=>{let q=[],t=0;window.requestAnimationFrame=f=>q.push(f);window.advanceDisplay=(n,ms)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=ms;const a=q;q=[];for(const f of a)f(t)}}})
  await p.goto(base+'?test&replay-clock&maitrise=options')
  await ready(p)
  const choice=p.locator('#mastery-mode')
  await p.locator('#contact-replay').selectOption('lateraux')
  await p.locator('#contact-play').click()
  const traceClock=(n)=>p.evaluate(n=>Array.from({length:n},()=>{
   window.advanceDisplay(1,1000/60)
   const l=window.__lab,p=l.continuityPose()
   return {t:l.replayState().tick,s:p.speed,x:p.root[0],z:p.root[1],phase:p.phase,appui:p.appui,body:p.body}
  }),n)
  const speedA=await traceClock(71)
  await p.screenshot({path:capture+'/avec-ballon.png'})
  speedA.push(...await traceClock(105))
  assert.equal(speedA.at(-1).t,160)
  await p.locator('summary').filter({hasText:'Options visuelles'}).click()
  await p.locator('#mastery-noball').click()
  assert.equal(await p.evaluate(()=>window.__lab.masteryRead().withoutBall),true)
  // Reclose options: compare without changing the observation viewport.
  await p.locator('summary').filter({hasText:'Options visuelles'}).click()
  const speedB=await traceClock(71)
  await p.screenshot({path:capture+'/sans-ballon.png'})
  speedB.push(...await traceClock(106))
  const paired=new Map(speedA.filter(x=>x.t>0).map(x=>[x.t,x]))
  const rows=speedB.filter(x=>paired.has(x.t))
  const max=Math.max(...rows.map(x=>Math.abs(paired.get(x.t).s-x.s)))
  const root=Math.max(...rows.map(x=>Math.hypot(paired.get(x.t).x-x.x,paired.get(x.t).z-x.z)))
  const support=rows.filter(x=>x.appui!==paired.get(x.t).appui).length
  assert(max<1e-10&&root<1e-9,'same speed and root path when compared at the same tick')
  await writeFile(capture+'/locomotion-calee.json',JSON.stringify({uniqueTicks:new Set(rows.map(x=>x.t)).size,speedMaxError:max,pelvisRootMaxError:root,supportDifferentFrames:support,withBall:speedA,withoutBall:speedB},null,2))
  await p.locator('#validation-free').click()
  assert.equal(await p.evaluate(()=>window.__lab.masteryRead().withoutBall),false)
  for(const mode of ['reference','directe','options']){
   await choice.selectOption(mode)
   await p.waitForURL(new RegExp('maitrise='+mode))
   await ready(p)
   await p.locator('#contact-replay').selectOption('angle-vif')
   await p.locator('#contact-play').click()
   await p.evaluate(()=>window.advanceDisplay(63,1000/60))
   await p.screenshot({path:capture+'/'+mode+'.png'})
  }
  assert.deepEqual(errors,[])
  console.log('UI : trois profils, replay identique, comparaison sans ballon calée au tick, jeu libre.')
  await p.close()
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
