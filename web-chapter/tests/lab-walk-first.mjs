import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
const variants=(process.env.STP_MODES??'avant,complet').split(',')
try {
 for(const mode of variants){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&essai=45&vue=feet&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel=foulee&intention='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[mode]=await page.evaluate(()=>{
   const a=window.__lab,steady=[],turns=[],other=[]
   const dir=(f,g=0)=>({x:f*Math.cos(g),z:f*Math.sin(g),analogMovement:true})
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
    for(const force of [.18,.23,.27,.32,.36,.49])for(const ang of [0,.38]){
     a.reset(); const input=dir(force,ang)
     a.series(24,input)
     const b=a.snapshot()
     let last=b,steps=0,preps=0,abort=0,active=0,minGap=4,maxGap=0,lost=false,between=[],noTouch=0,minShoe=0,maxCalf=0
     for(let i=0;i<150;i++){
      const s=a.advancePose(input)
      if(s.contacts.length===last.contacts.length)noTouch++
      else{between.push(noTouch+1);noTouch=0}
      if(s.plan&&!s.plan.hit&&(!last.plan||last.plan.hit||s.plan.age<last.plan.age-.001))preps++
      if(last.plan&&!last.plan.hit&&!s.plan&&s.contacts.length===last.contacts.length)abort++
      if(s.plan)active++;else steps++
      minGap=Math.min(minGap,s.gap);maxGap=Math.max(maxGap,s.gap);lost||=s.carrier!=='player'
      minShoe=Math.min(minShoe,a.exactLeatherGap());maxCalf=Math.max(maxCalf,a.visibleLegDepth())
      last=s
     }
     steady.push({foot,force,ang,steps,active,preps,abort,n:last.contacts.length-b.contacts.length,
      minGap,maxGap,lost,dist:Math.hypot(last.p.x-b.p.x,last.p.z-b.p.z),minShoe,maxCalf,between,writes:last.positionUpdates-b.positionUpdates})
    }
    for(const force of [.23,.27,.32,.36]) for(const phase of [38,48,57,66])for(const side of [-1,1])for(const degrees of [45,90]){
     a.reset();a.series(phase,dir(force))
     const before=a.snapshot(),ang=side*degrees*Math.PI/180,input=dir(force,ang)
     let first=0,good=0,lost=false,wrong=false
     for(let i=1;i<=38;i++){
      a.series(1,input);const s=a.snapshot()
      const v=Math.hypot(s.ball.vx,s.ball.vz)
      if(!good&&v>.15&&(Math.cos(ang)*s.ball.vx+Math.sin(ang)*s.ball.vz)/v>.9)good=i
      if(!first&&s.contacts.length>before.contacts.length){
       first=i;const aim=s.contacts.at(-1).exitDir
       wrong=aim?Math.cos(ang)*aim.x+Math.sin(ang)*aim.z<.60:true
      }
      lost||=s.carrier!=='player'
     }
     turns.push({foot,force,phase,side,degrees,first,good,lost,wrong})
    }
   }
   for(const [name,frames,input] of [['still',100,dir(0)],['fine',100,{...dir(.27,.65),fine:true}],['sprint',100,{...dir(.95,.25),sprint:true}],['trot',100,dir(.62,.65)]]){
    a.reset();other.push([name,a.series(frames,input)])
   }
   return {steady,turns,other}
  })
  assert.deepEqual(errors,[]);await page.close()
  console.error('mesures collectées',mode)
 }
 const med=xs=>xs.toSorted((x,y)=>x-y)[Math.floor(xs.length/2)]??0
 for(const [mode,x] of Object.entries(readings)){
  const s=x.steady.filter(h=>h.force>=.23&&h.force<=.36)
  const t=x.turns
  for(const [f,level] of Object.entries(Object.groupBy(s,x=>x.force))){
   console.log(mode,f,JSON.stringify(level.map(h=>[h.foot,h.ang,h.preps,h.abort,h.n,h.active,h.lost,+h.dist.toFixed(2),+h.maxGap.toFixed(2),+h.minShoe.toFixed(3),+h.maxCalf.toFixed(3)])))
  }
  console.log(mode,JSON.stringify({preps:s.reduce((n,x)=>n+x.preps,0),aborts:s.reduce((n,x)=>n+x.abort,0),touches:s.reduce((n,x)=>n+x.n,0),active:s.reduce((n,x)=>n+x.active,0),lostStraight:s.filter(x=>x.lost).length,lostTurn:t.filter(x=>x.lost).length,unresolved:t.filter(x=>!x.good).length,worst:t.reduce((n,x)=>Math.max(n,x.good||39),0),median45:med(t.filter(x=>x.degrees===45).map(x=>x.good||39)),median90:med(t.filter(x=>x.degrees===90).map(x=>x.good||39)),wrong:t.filter(x=>x.wrong).length}))
  assert.deepEqual(x.other,readings.avant.other)
 }
 if(readings.complet){
  const base=readings.avant,next=readings.complet
  const zone=x=>x.steady.filter(s=>s.force===.27||s.force===.32)
  assert.ok(zone(next).reduce((n,s)=>n+s.active,0)<zone(base).reduce((n,s)=>n+s.active,0)*.75)
  assert.ok(zone(next).reduce((n,s)=>n+s.preps,0)<zone(base).reduce((n,s)=>n+s.preps,0)*.80)
  assert.ok(zone(next).every(s=>!s.abort&&!s.lost&&s.writes===0&&s.minShoe>-.003&&s.maxCalf<.003))
  assert.ok(next.steady.every((s,i)=>s.dist>=base.steady[i].dist*.91))
  assert.ok(next.turns.every(s=>!s.lost&&!s.wrong))
  assert.ok(next.turns.filter(s=>!s.good).length<=base.turns.filter(s=>!s.good).length)
  for(const angle of [45,90]){
   assert.ok(med(next.turns.filter(x=>x.degrees===angle).map(x=>x.good||39))<=med(base.turns.filter(x=>x.degrees===angle).map(x=>x.good||39)))
  }
 }
 if(process.env.STP_TRACE)await writeFile(process.env.STP_TRACE,JSON.stringify(readings))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
