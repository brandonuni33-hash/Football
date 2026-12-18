import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]+'lab.html'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const result={},capture=process.env.STP_POCKET_CAPTURE
if(capture)await mkdir(capture,{recursive:true})
try{
 for(const mode of ['options','foulee']){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1}),errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'?test&vue=side&maitrise='+mode)
  await p.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100})
  result[mode]=await p.evaluate(()=>{
   const a=window.__lab, out=[]
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const stick of [.10,.18,.24,.33]){
     for(const change of [0,90,-90,135,180]){
      a.reset();let start=null,range=null,end=null,t=-1,drop=0,maxGap=0,retouch=-1,minBoot=Infinity
      for(let i=0;i<165;i++){
       const k=i>=41?change:0,angle=k*Math.PI/180
       const m=change===135&&i>=41&&i<56?0:stick
       a.series(1,{x:m*Math.cos(angle),z:m*Math.sin(angle),analogMovement:true})
       const s=a.snapshot()
       const afterTurn=change===135?56:41
       if(t<0&&s.contacts.length){t=i;start=s;range=s.contacts[0].exit}
       if(t>=0&&i===t+12)end=s
       if(i>=t+9&&i<t+25){const feet=a.continuityPose().feet;minBoot=Math.min(minBoot,...feet.map(f=>Math.hypot(s.ball.x-f[0],s.ball.z-f[2])))}
       if(i>afterTurn&&retouch<0&&s.contacts.some(e=>Math.round(e.time*60)-1>=afterTurn))retouch=i-afterTurn
       drop+=s.carrier!=='player'?1:0;maxGap=Math.max(maxGap,s.gap)
      }
      const s=a.snapshot(),j=a.contactJournal().filter(e=>e.kind==='touch')
      out.push({foot,stick,change,first:t,firstSpeed:range,travel:start&&end?Math.hypot(end.ball.x-start.ball.x,end.ball.z-start.ball.z):null,
       minBoot:Math.min(minBoot,1e3),retouch,drop,maxGap,failed:s.failed,count:s.contacts.length,stride:a.masteryRead().strideCount,
       duplicate:j.length-new Set(j.map(e=>e.tick)).size,writes:s.positionUpdates})
     }
    }
   }
   for(const name of ['sprint','fine']){
    a.reset()
    const flags=name==='sprint'?{x:1,z:0,sprint:true}:{x:.16,z:0,fine:true}
    a.series(90,{...flags,analogMovement:true})
    out.push({name,stride:a.masteryRead().strideCount,events:a.snapshot().contacts})
   }
   return out
  })
  assert.deepEqual(errors,[])
  const r=result[mode].filter(x=>!x.name)
  assert(r.every(x=>x.duplicate===0&&x.writes===1))
  assert(result[mode].filter(x=>x.name).every(x=>x.stride===0))
  if(mode==='foulee')assert.deepEqual(result[mode].filter(x=>x.name),result.options.filter(x=>x.name))
  if(capture){
   await p.locator('#contact-replay').selectOption('deux-pas')
   await p.locator('#contact-play').click()
   await p.evaluate(()=>{for(let i=0;i<16;i++)document.querySelector('#validation-frame').click()})
   await p.waitForTimeout(120)
   await p.evaluate(()=>window.__lab.view())
   await p.screenshot({path:capture+'/'+mode+'-depart.png'})
   await p.evaluate(()=>{for(let i=0;i<42;i++)document.querySelector('#validation-frame').click()})
   await p.waitForTimeout(120);await p.evaluate(()=>window.__lab.view())
   await p.screenshot({path:capture+'/'+mode+'-coupe.png'})
  }
  await p.close()
 }
 if(process.env.STP_POCKET_OUT)await writeFile(process.env.STP_POCKET_OUT,JSON.stringify(result,null,2))
 for(const m of Object.keys(result)){
  const r=result[m].filter(x=>!x.name)
  console.log(m,r.length,'scénarios',r.filter(x=>x.change&&x.retouch<0).length,'sans retouche',r.reduce((n,x)=>n+x.failed,0),'expirations',r.reduce((n,x)=>n+x.drop,0),'ticks hors possession')
 }
} finally {await browser.close();await new Promise(r=>server.httpServer.close(r))}
