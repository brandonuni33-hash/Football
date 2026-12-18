import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {contactReplays,replaySample} from '../src/contact-replays.ts'

const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]+'lab.html'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const profile={...devices['iPhone 13 landscape'],deviceScaleFactor:1}
const capture=process.env.STP_MOTION_CAPTURE
const fixtures=Object.entries(contactReplays).map(([id,f])=>({id,ball:f.ball,input:Array.from({length:f.count},(_,i)=>({...replaySample(id,i),analogMovement:!id.startsWith('circle')&&!id.startsWith('offset')}))}))
for(const sign of [-1,1])fixtures.push({id:'world45 '+sign,world:true,input:Array.from({length:110},()=>({x:.18*Math.SQRT1_2,z:sign*.18*Math.SQRT1_2,analogMovement:true}))})
fixtures.push({id:'sinus',input:Array.from({length:200},(_,i)=>{const a=.75*Math.sin(i/18);return {x:.17*Math.cos(a),z:.17*Math.sin(a),analogMovement:true}})})
const result={}
const waitReady=p=>p.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100,timeout:14000})
const inspect=({fixtures})=>{
 const l=window.__lab, results=[]
 for(const foot of [-1,1]){
  if(l.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
  for(const f of fixtures){
   l.reset()
   if(f.ball)l.ballProbe(f.ball[0],foot===1?-f.ball[1]:f.ball[1],0,0)
   let prev,firstBall=-1,firstContact=-1,firstBoot=-1,maxGap=0,free=0,maxDepth=0,slipTicks=0,slideTotal=0,slipPeak=0,phaseBack=0,maxYaw=0,turnError=0,turnSamples=0,n=0,visualN=0,visualDrop=0
   let prevBody
   const elapsed=[],visible=[],stamps=[]
   for(const [i,input] of f.input.entries()){
    const current={...input,z:!f.world&&foot===1?-input.z:input.z}
    const at=performance.now();l.series(1,current);const dt=performance.now()-at
    const s=l.snapshot(),p=l.continuityPose()
    if(i>14)elapsed.push(dt)
    maxGap=Math.max(maxGap,s.gap);free+=Number(s.carrier!=='player')
    maxDepth=Math.max(maxDepth,l.ballDepth())
    if(firstBall<0&&Math.hypot(s.ball.vx,s.ball.vz)>.03)firstBall=i
    if(firstBoot<0&&l.limbContacts().some(k=>k.part==='boot'&&k.impulse>0))firstBoot=i
    if(s.contacts.length>n){
     if(firstContact<0)firstContact=i
     n=s.contacts.length;l.view()
     const gap=l.shoeClearance();if(Number.isFinite(gap))visible.push(gap)
     const e=s.contacts.at(-1),m=Math.hypot(current.x,current.z)
     if(m>.01&&e.exitDir){
      turnError+=Math.acos(Math.max(-1,Math.min(1,(current.x*e.exitDir.x+current.z*e.exitDir.z)/m)));turnSamples++
     }
    }
    if(prev){
     const idx=p.appui===1?0:1,delta=(p.phase-prev.phase+1.5)%1-.5
     if(p.speed>.08&&delta<-.001)phaseBack++
     maxYaw=Math.max(maxYaw,Math.abs((p.yaw-prev.yaw+Math.PI*3)%(Math.PI*2)-Math.PI))
     if(p.appui&&p.appui===prev.appui&&p.feet[idx][1]<.116&&prev.feet[idx][1]<.116){
      const d=Math.hypot(p.feet[idx][0]-prev.feet[idx][0],p.feet[idx][2]-prev.feet[idx][2])
      slideTotal+=d;slipPeak=Math.max(slipPeak,d);slipTicks++
     }
    }
    if(p.speed>.24){visualN++;if(prevBody>.04&&p.body<=.001)visualDrop++}
    prevBody=p.body;prev=p
    if(i===14||i===30)stamps.push({pos:p.root,yaw:p.yaw,phase:p.phase,feet:p.feet})
   }
   const s=l.snapshot(),journal=l.contactJournal(),touches=journal.filter(e=>e.kind==='touch')
   elapsed.sort((a,b)=>a-b)
   results.push({id:f.id,foot,firstBall,firstContact,firstBoot,maxGap,free,maxDepth,slipTicks,slideTotal,slipPeak,phaseBack,maxYaw,
    meanDirectionError:turnSamples?turnError/turnSamples*180/Math.PI:null,visible,visualN,visualDrop,stamps,failed:s.failed,count:s.contacts.length,
    peakExit:Math.max(0,...s.contacts.map(e=>e.exit)),assist:pCount(),journal,positionUpdates:s.positionUpdates,
    p95:elapsed[Math.floor(elapsed.length*.95)]??0})
   function pCount(){return l.continuityPose().impulses}
  }
 }
 return results
}
try{
 if(capture)await mkdir(capture,{recursive:true})
 for(const mode of [0,1]){
  const p=await browser.newPage(profile);const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('response',r=>{if(r.status()>=400&&process.env.STP_TRACE_HTTP)console.error(r.status(),r.url())})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'?test&mouvement='+mode)
  await waitReady(p).catch(e=>{throw Error(JSON.stringify({title:errors,body:p.url(),error:e.message}))})
  result[mode]=await p.evaluate(inspect,{fixtures})
  assert.deepEqual(errors,[])
  for(const r of result[mode]){
   const j=r.journal.filter(e=>e.kind==='touch')
   assert.equal(j.length,r.assist,'Count at applyImpulse agrees with journal')
   assert.equal(new Set(j.map(e=>e.tick)).size,r.assist,'Single assistance per tick')
   assert.equal(new Set(j.map(e=>e.id)).size,r.assist,'Single assistance per plan')
   assert.ok(r.positionUpdates<2)
  }
  await p.close()
 }
 if(process.env.STP_MOTION_OUT)await writeFile(process.env.STP_MOTION_OUT,JSON.stringify(result,null,2))
 for(const m of [0,1])console.log('Motion '+m+': '+result[m].length+' scénarios, '+result[m].reduce((n,r)=>n+r.failed,0)+' expirations, '+result[m].reduce((n,r)=>n+r.free,0)+' ticks hors possession')
 if(process.env.STP_MOTION_UI==='1'||capture){
  for(const m of [0,1]){
   const p=await browser.newPage(profile)
   await p.addInitScript(()=>{let q=[],t=0;window.requestAnimationFrame=f=>q.push(f);window.advanceDisplay=(n,ms)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=ms;const a=q;q=[];for(const f of a)f(t)}}})
   await p.goto(base+'?test&replay-clock&mouvement='+m)
   await waitReady(p)
   await p.locator('#contact-replay').selectOption('diagonal')
   const state=()=>p.evaluate(()=>{const l=window.__lab,s=l.snapshot(),a=l.continuityPose();return {tick:l.replayState().tick,b:[s.ball.x,s.ball.z,s.ball.vx,s.ball.vz],p:a.root,phase:a.phase,c:s.contacts.length}})
   for(let i=0;i<20;i++)await p.locator('#validation-frame').click()
   const exact=await state()
   assert.equal(exact.tick,20)
   await p.evaluate(()=>window.advanceDisplay(10,1000/60))
   assert.deepEqual(await state(),exact,'Paused rAF cannot advance the simulation')
   for(const rate of ['1','.5','.25']){
    await p.locator('#validation-rate').selectOption(rate)
    await p.locator('#contact-play').click()
    for(let i=0;i<140;i++){
     if((await state()).tick===20)break
     await p.evaluate(()=>window.advanceDisplay(1,1000/60))
    }
    assert.deepEqual(await state(),exact,'The same replay at the same tick is identical regardless of playback rate')
    if(capture)await p.screenshot({path:capture+'/diag-mode'+m+'-rate'+rate+'.png'})
   }
   await p.locator('#validation-pause').click()
   for(const camera of ['gameplay','side','feet','top']){
    await p.locator('#validation-camera').selectOption(camera)
    assert.equal(await p.evaluate(()=>window.__lab.replayState().cam),camera)
    assert(await p.evaluate(()=>document.querySelector('#lab-world').getBoundingClientRect().bottom<=document.querySelector('#contact-lab-panel').getBoundingClientRect().top),'Rail does not overlap the rendered view')
    if(capture)await p.screenshot({path:capture+'/camera-'+camera+'-'+m+'.png'})
   }
   await p.locator('summary').filter({hasText:'Options visuelles'}).click()
   await p.locator('#validation-full').click()
   assert.equal(await p.locator('body').evaluate(b=>b.classList.contains('clean-validation')),true)
   await p.evaluate(()=>window.advanceDisplay(2,1000/60))
   if(capture)await p.screenshot({path:capture+'/clean-'+m+'.png'})
   await p.locator('#lab-world').click()
   await p.locator('#validation-free').click()
   assert.equal(await p.evaluate(()=>window.__lab.replayState().id),undefined)
   await p.locator('#contact-compare').click()
   await p.waitForURL(new RegExp('mouvement='+(1-m)))
   await p.close()
  }
  console.log('Modes UI vérifiés : 1× / 0,5× / 0,25× / pas exact, quatre vues, plein écran, jeu libre, A/B.')
 }
} finally {await browser.close();await new Promise(r=>server.httpServer.close(r))}
