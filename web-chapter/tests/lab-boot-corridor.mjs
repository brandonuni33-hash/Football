import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
const variants=(process.env.STP_MODES??'avant,candidat').split(',')
try {
 for(const mode of variants){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&essai=45&vue=feet&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel=foulee&intention=complet&couloir='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[mode]=await page.evaluate(quick=>{
   const a=window.__lab,rows=[],other=[]
   const dir=(f,g=0)=>({x:f*Math.cos(g),z:f*Math.sin(g),analogMovement:true})
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
    for(const force of quick?[.23,.32]:[.17,.23,.27,.32,.38])for(const scenario of quick?['ligne','g45','d45','g90','d90','courbe']:['ligne','diagonale','g45','d45','g90','d90','courbe','arrêt']){
     a.reset()
     let overlaps=0,maxOverlap=0,visual=0,maxVisual=0,cross=0,behind=0,visualCross=0,maxAnkleJump=0,last=null,lastTouch=0,turnAt=null,lost=0,writes=0,preps=0,lastPlan=null
     const boot=[],roll=[],frames=[],flip=scenario[0]==='g'?-1:1,angle=scenario.endsWith('90')?Math.PI/2:Math.PI/4
     for(let i=0;i<120;i++){
      const cut=scenario==='g45'||scenario==='d45'||scenario==='g90'||scenario==='d90'
      const heading=scenario==='diagonale'?.64:cut&&i>=50?flip*angle:scenario==='courbe'?Math.max(0,i-24)*.027:0
      const input=dir(scenario==='arrêt'&&i>=40&&i<70?0:force,heading)
      const s=a.advancePose(input),p=a.continuityPose(),f=p.feet,v=a.shoePositions()
      const lat=(u,w)=>(u[0]-w[0])*Math.cos(p.yaw)-(u[2]-w[2])*Math.sin(p.yaw)
      const front=(u,w)=>(u[0]-w[0])*Math.sin(p.yaw)+(u[2]-w[2])*Math.cos(p.yaw)
      const w=lat(f[0],f[1]),wv=lat(v[0],v[1])
      if(w<-.012)cross++
      if(wv<-.012)visualCross++
      const k=foot===1?0:1,l=1-k
      if(w<-.012&&front(f[k],f[l])<-.05)behind++
      const pen=a.ballDepth(),vp=Math.max(-a.exactLeatherGap(),a.visibleLegDepth())
      if(pen>.004)overlaps++
      if(vp>.008)visual++
      maxOverlap=Math.max(maxOverlap,pen);maxVisual=Math.max(maxVisual,vp)
      if(last)for(let k=0;k<2;k++)maxAnkleJump=Math.max(maxAnkleJump,Math.hypot(...v[k].map((x,j)=>x-last[k][j])))
      last=v
      if(s.contacts.length>lastTouch){
       const c=s.contacts.at(-1);boot.push({i,side:c.side,exit:c.exit,x:s.ball.x,z:s.ball.z,dir:c.exitDir,kind:c.surface});lastTouch=s.contacts.length
      }
      if(boot.length&&i-boot.at(-1).i===8){
       const c=boot.at(-1),d=(s.ball.x-c.x)*c.dir.x+(s.ball.z-c.z)*c.dir.z
       if(i<50||!cut)roll.push(d)
      }
      if(cut&&i>=50&&turnAt===null){
       const speed=Math.hypot(s.ball.vx,s.ball.vz)
       if(speed>.15&&(Math.cos(heading)*s.ball.vx+Math.sin(heading)*s.ball.vz)/speed>.9)turnAt=i-49
      }
      if(s.plan&&!s.plan.hit&&(!lastPlan||lastPlan.hit||s.plan.age<lastPlan.age-.001))preps++
      lastPlan=s.plan
      if(s.carrier!=='player')lost++
      writes=s.positionUpdates
      frames.push({i,w,vp,pen,gap:s.gap})
     }
     rows.push({force,scenario,foot,cross,behind,visualCross,overlaps,maxOverlap,visual,maxVisual,maxAnkleJump,lost,writes,preps,boot,roll,turnAt,frames})
    }
   }
   for(const [name,input] of [['still',dir(0)],['fine',{...dir(.27,.65),fine:true}],['sprint',{...dir(.95,.25),sprint:true}],['trot',dir(.62,.65)]]){
    a.reset();other.push([name,a.series(85,input)])
   }
   return {rows,other}
  },process.env.STP_QUICK==='1')
  assert.deepEqual(errors,[]);await page.close();console.error('mesures collectées',mode)
 }
 const pct=(xs,p)=>xs.toSorted((x,y)=>x-y)[Math.floor((xs.length-1)*p)]??0
 for(const [mode,x] of Object.entries(readings)){
  const s=x.rows.filter(h=>h.force<=.34),t=s.filter(x=>x.scenario.endsWith('45')||x.scenario.endsWith('90'))
  for(const [f,level] of Object.entries(Object.groupBy(s,x=>x.force))){
   console.log(mode,f,JSON.stringify({cross:level.reduce((n,x)=>n+x.cross,0),visualCross:level.reduce((n,x)=>n+x.visualCross,0),behind:level.reduce((n,x)=>n+x.behind,0),physical:level.reduce((n,x)=>n+x.overlaps,0),physMax:+Math.max(...level.map(x=>x.maxOverlap)).toFixed(4),visual:level.reduce((n,x)=>n+x.visual,0),visMax:+Math.max(...level.map(x=>x.maxVisual)).toFixed(4),plan:level.reduce((n,x)=>n+x.preps,0),roll:+pct(level.filter(x=>['ligne','diagonale'].includes(x.scenario)).flatMap(x=>x.roll),.5).toFixed(4),n:level.reduce((n,x)=>n+x.boot.length,0),lost:level.filter(x=>x.lost).length}))
  }
  console.log(mode,JSON.stringify({turn45:pct(t.filter(x=>x.scenario.endsWith('45')).map(x=>x.turnAt??71),.5),turn90:pct(t.filter(x=>x.scenario.endsWith('90')).map(x=>x.turnAt??71),.5),noTurn:t.filter(x=>!x.turnAt).length,writes:s.filter(x=>x.writes>1).length}))
  assert.deepEqual(x.other,readings.avant.other)
 }
 if(readings.candidat&&!process.env.STP_QUICK){
  const base=readings.avant.rows.filter(x=>x.force<=.34),next=readings.candidat.rows.filter(x=>x.force<=.34)
  assert.ok(next.every(x=>x.writes<=1&&x.lost===0&&x.maxOverlap<.004))
  assert.ok(next.reduce((n,x)=>n+x.cross,0)<base.reduce((n,x)=>n+x.cross,0)*.25)
  assert.ok(next.reduce((n,x)=>n+x.behind,0)<=base.reduce((n,x)=>n+x.behind,0))
  assert.ok(next.filter(x=>x.scenario.endsWith('45')||x.scenario.endsWith('90')).every(x=>x.turnAt!==null))
  for(const f of [.27,.32]){
   const forward=rows=>rows.filter(x=>x.force===f&&['ligne','diagonale'].includes(x.scenario)).flatMap(x=>x.roll)
   assert.ok(pct(forward(next),.5)>pct(forward(base),.5)+.018)
  }
  assert.deepEqual(next.filter(x=>x.force===.17),base.filter(x=>x.force===.17))
 }
 if(process.env.STP_TRACE)await writeFile(process.env.STP_TRACE,JSON.stringify(readings))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
