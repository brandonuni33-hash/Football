import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {contactReplays,replaySample} from '../src/contact-replays.ts'

const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const tests=Object.entries(contactReplays).map(([id,f])=>({id,ball:f.ball,input:Array.from({length:f.count},(_,i)=>({...replaySample(id,i),analogMovement:!id.startsWith('circle')&&!id.startsWith('offset')}))}))
tests.push(...[.13,.18,.27].flatMap(stick=>[-.22,-.08,.04,.22].map(z=>({id:'matrix-'+stick+'/'+z,ball:[.405,z],input:Array.from({length:40},()=>({x:stick,z:0}))}))))
const out={}
try {
 for(const mode of [0,1]){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];p.on('pageerror',e=>errors.push(String(e)))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test&contact-fondation='+mode)
  await p.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100})
  out[mode]=await p.evaluate(fixtures=>{
   const lab=window.__lab, data=[]
   for(const foot of [-1,1]){
    if(lab.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const f of fixtures){
     let maxGap=0,free=0,firstGeometry=-1,firstMotion=-1,previous=0
     const tickCosts=[], visible=[]
     const trace=[]
     lab.reset()
     if(f.ball)lab.ballProbe(f.ball[0],foot===1?-f.ball[1]:f.ball[1],0,0)
     for(const [i,input] of f.input.entries()){
      const x=foot===1?-input.z:input.z
      const at=performance.now();lab.series(1,{...input,z:x});const cost=performance.now()-at
      if(i>=16)tickCosts.push(cost)
      const s=lab.snapshot(),t=lab.contactTrace(),m=lab.limbContacts()
      if(s.contacts.length===0||i<14)trace.push({i,t,side:s.plan?.side,surface:s.plan?.surface,support:s.support})
      if(m.some(k=>k.part==='boot'&&k.impulse>0)&&firstGeometry<0)firstGeometry=i
      if(firstMotion<0&&Math.hypot(s.ball.vx,s.ball.vz)>.03)firstMotion=i
      maxGap=Math.max(maxGap,s.gap);free+=Number(s.carrier!=='player')
      if(f.id.startsWith('offset')&&s.contacts.length>previous){const e=s.contacts.at(-1);lab.view();visible.push(Math.abs(lab.shoeClearance()??NaN));previous=s.contacts.length}
     }
     const s=lab.snapshot(),j=lab.contactJournal(),contacts=s.contacts
     tickCosts.sort((a,b)=>a-b)
     data.push({id:f.id,foot,tickP50:tickCosts[Math.floor(tickCosts.length*.50)],tickP95:tickCosts[Math.floor(tickCosts.length*.95)],visible,maxGap,free,fail:s.failed,positionUpdates:s.positionUpdates,
      first:contacts.length?Math.round(contacts[0].time*60)-1:-1,firstSpeed:contacts[0]?.exit??0,firstGeometry,firstMotion,
      contacts:contacts.length,weak:contacts.filter(t=>t.side!==foot).length,soles:contacts.filter(t=>t.surface==='sole').length,
      journal:j,touchEvents:j.filter(e=>e.kind==='touch').length,trace:f.id.startsWith('offset')?trace:undefined})
    }
   }
   return data
  },tests)
  assert.deepEqual(errors,[])
  for(const r of out[mode]){
   assert.ok(r.positionUpdates<2,'No repeat translation: '+r.id)
   const touched=r.journal.filter(e=>e.kind==='touch')
   assert.equal(new Set(touched.map(e=>e.id)).size,touched.length,'Unique plan IDs')
   assert.equal(new Set(touched.map(e=>e.tick)).size,touched.length,'Max one intentional impulse per tick')
   assert.ok(touched.every(e=>e.proof&&e.toi>=0&&e.toi<=1&&e.impulse.every(Number.isFinite)))
   if(mode===0)assert.equal(touched.length,0)
  }
  await p.close()
 }
 if(process.env.STP_CAPTURE){
  await mkdir(process.env.STP_CAPTURE,{recursive:true})
  for(const mode of [0,1]) {
   const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
   await p.addInitScript(()=>{let q=[],t=0;window.requestAnimationFrame=f=>q.push(f);window.advanceDisplay=(n,ms)=>{if(!t)t=performance.now();for(let i=0;i<n;i++){t+=ms;const a=q;q=[];for(const f of a)f(t)}}})
   await p.goto(base+'lab.html?test&replay-clock&contact-vue=1&contact-fondation='+mode)
   await p.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100})
   await p.locator('#contact-replay').selectOption('offset13')
   await p.locator('#contact-play').click()
   const elapsed=await p.evaluate(()=>{window.advanceDisplay(12,1000/60);return window.__lab.snapshot().time})
   assert(elapsed>.12,'normal playback advanced')
   await p.screenshot({path:process.env.STP_CAPTURE+'/offset-'+mode+'-normal.png'})
   await p.locator('#slow').click()
   await p.locator('#slow').click()
   await p.locator('#contact-play').click()
   for(let i=1;i<=5;i++){
    await p.evaluate(()=>window.advanceDisplay(6,1000/60))
    await p.screenshot({path:process.env.STP_CAPTURE+'/offset-'+mode+'-slow-'+i+'.png'})
   }
   assert.equal(await p.locator('#slow').innerText(),'0,25×')
   const slowTime=await p.evaluate(()=>window.__lab.snapshot().time)
   assert(slowTime>.08&&slowTime<.18,'slow playback advances fewer ticks')
   await p.locator('#contact-compare').click()
   await p.waitForURL(new RegExp('contact-fondation='+(1-mode)))
   await p.close()
  }
 }
 if(process.env.STP_CONTACT_RESULTS)await writeFile(process.env.STP_CONTACT_RESULTS,JSON.stringify(out,null,2))
 for(const m of [0,1])console.log('Mode '+m+': '+out[m].length+' scénarios, '+out[m].reduce((n,r)=>n+r.contacts,0)+' touches, '+out[m].reduce((n,r)=>n+r.fail,0)+' plans expirés')
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
