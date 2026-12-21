import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
try {
 for(const mode of ['libre','deux-appuis']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&touche=franche&crochet=appui&roulement='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[mode]=await page.evaluate(()=>{
   const a=window.__lab,turns=[],runs=[],other=[]
   const dir=(force,angle)=>({x:force*Math.cos(angle),z:force*Math.sin(angle),analogMovement:true})
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
    for(const force of [.21,.27,.32,.37,.49]){
     a.reset();const straight=dir(force,0)
     a.series(30,straight);const b=a.snapshot()
     const samples=a.series(150,straight);const e=a.snapshot()
     runs.push({foot,force,n:e.contacts.length-b.contacts.length,d:e.p.x-b.p.x,min:Math.min(...samples.map(s=>s.gap)),max:Math.max(...samples.map(s=>s.gap)),loss:samples.some(s=>s.carrier!=='player'),writes:e.positionUpdates,intervals:e.contacts.slice(b.contacts.length).map((c,i,all)=>i?+(c.time-all[i-1].time).toFixed(3):0).slice(1)})
     if(force>.4)continue
     for(const side of [-1,1]) for(const phase of [38,44,50,56,62,68]){
      a.reset();a.series(phase,straight);const before=a.snapshot()
      const ang=side*Math.PI/4,input=dir(force,ang)
      let first=0,good=0,contactGood=0,wrong=false,lost=false
      for(let j=1;j<=36;j++){
       a.series(1,input); const s=a.snapshot()
       const norm=Math.hypot(s.ball.vx,s.ball.vz)
       if(!good&&norm>.15&&(Math.cos(ang)*s.ball.vx+Math.sin(ang)*s.ball.vz)/norm>.94)good=j
       if(s.contacts.length>before.contacts.length){
        const p=s.contacts.at(-1),d=p.exitDir?Math.cos(ang)*p.exitDir.x+Math.sin(ang)*p.exitDir.z:0
        if(!first){first=j;wrong=d<.70}
        if(!contactGood&&d>.94)contactGood=j
       }
       lost ||= s.carrier!=='player'
      }
      turns.push({foot,force,side,phase,first,good,contactGood,wrong,lost})
     }
    }
   }
   for(const input of [{x:0,z:0},{...dir(.23,.65),fine:true},{...dir(.95,.25),sprint:true},dir(.60,.65)]){
    a.reset();other.push(a.series(100,input))
   }
   return {runs,turns,other}
  })
  assert.deepEqual(errors,[]);await page.close()
 }
 const b=readings.libre,c=readings['deux-appuis']
 const med=xs=>xs.toSorted((x,y)=>x-y)[Math.floor(xs.length/2)]
 for(const [k,r] of Object.entries(readings)){
  console.log(k,JSON.stringify(r.runs))
  for(const force of [.21,.27,.32,.37]){
   const ts=r.turns.filter(x=>x.force===force)
   console.log(force, JSON.stringify({first:med(ts.map(x=>x.first||37)),good:med(ts.map(x=>x.good||37)),strict:med(ts.map(x=>x.contactGood||37)),empty:ts.filter(x=>!x.good).length,wrong:ts.filter(x=>x.wrong).length,lost:ts.filter(x=>x.lost).length}))
  }
 }
 console.log('notable regressions',JSON.stringify(c.turns.filter((x,i)=>(x.good||37)-(b.turns[i].good||37)>4)))
 assert.deepEqual(c.other,b.other)
 {
  assert.equal(c.turns.length,96)
  assert.ok(c.runs.every((x,i)=>!x.loss&&x.d>=b.runs[i].d*.93&&x.writes===b.runs[i].writes))
  assert.ok(c.turns.every(x=>!x.lost&&!x.wrong))
  assert.deepEqual(c.runs.filter(x=>x.force>=.37||x.force===.21),b.runs.filter(x=>x.force>=.37||x.force===.21))
  assert.ok(c.turns.filter(x=>!x.good).length<=b.turns.filter(x=>!x.good).length)
  assert.ok(med(c.turns.map(x=>x.good||37))<=med(b.turns.map(x=>x.good||37)))
  assert.ok(c.runs.filter(x=>x.force<.4).reduce((n,x)=>n+x.n,0)<b.runs.filter(x=>x.force<.4).reduce((n,x)=>n+x.n,0))
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
