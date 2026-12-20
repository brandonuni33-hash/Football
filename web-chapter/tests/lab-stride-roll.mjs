import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
try {
 for(const variant of ['avant','libre']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&touche=franche&crochet=appui&roulement='+variant)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[variant]=await page.evaluate(()=>{
   const a=window.__lab,steady=[],turns=[],level=[]
   const dir=(force,angle)=>({x:force*Math.cos(angle),z:force*Math.sin(angle),analogMovement:true})
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
    for(const force of [.44,.49,.53]) for(const side of [-1,1]){
     a.reset()
     const input=dir(force,side*.65)
     a.series(30,input)
     const start=a.snapshot(),samples=a.series(190,input),end=a.snapshot()
     steady.push({foot,force,side,touches:end.contacts.length-start.contacts.length,
      minGap:Math.min(...samples.map(s=>s.gap)),maxGap:Math.max(...samples.map(s=>s.gap)),maxSpeed:Math.max(...samples.map(s=>s.pace)),
      distance:Math.hypot(end.p.x-start.p.x,end.p.z-start.p.z),lost:samples.some(s=>s.carrier!=='player'),writes:end.positionUpdates})
    }
    for(const force of [.44,.53])for(const side of [-1,1])for(const angle of [Math.PI/4,Math.PI/2])for(const start of [45,51,58]){
     a.reset()
     a.series(start,dir(force,0))
     const before=a.snapshot()
     const intent=dir(force,angle*side)
     const tx=intent.x/force,tz=intent.z/force
     let touch=null, good=null, lost=false
     for(let i=1;i<=38;i++){
      a.series(1,intent)
      const s=a.snapshot()
      const v=Math.hypot(s.ball.vx,s.ball.vz)
      if(!touch&&s.contacts.length>before.contacts.length)touch=i
      if(!good&&v>.15&&(s.ball.vx*tx+s.ball.vz*tz)/v>.88)good=i
      lost||=s.carrier!=='player'
     }
     turns.push({foot,force,side,angle,start,touch,good,lost})
    }
   }
   for(const input of [{x:0,z:0},{...dir(.18,.65),fine:true},{...dir(1,.25),sprint:true},dir(.21,.65),dir(.60,.65)]){
    a.reset();level.push(a.series(100,input))
   }
   return {steady,turns,level}
  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 const a=readings.avant,b=readings.libre
 const med=xs=>xs.toSorted((x,y)=>x-y)[Math.floor(xs.length/2)]
 for(const [name,r] of Object.entries(readings)){
  const advanced=r.steady.filter(x=>x.force>=.49)
  console.log(name,JSON.stringify({steady:r.steady.length,turns:r.turns.length,mediumTouchMedian:med(advanced.map(x=>x.touches)),
   allTouches:r.steady.reduce((a,x)=>a+x.touches,0),minDistance:Math.min(...advanced.map(x=>x.distance)),
   loss:[...r.steady,...r.turns].filter(x=>x.lost).length, maxGap:Math.max(...r.steady.map(x=>x.maxGap)),
   emptyTurns:r.turns.filter(x=>!x.good).length,turnTicks:med(r.turns.map(x=>x.good??39)),
   firstTurnTouchTicks:med(r.turns.map(x=>x.touch??39))}))
 }
 const reg=b.turns.map((x,i)=>({a:a.turns[i],b:x}))
 console.log('Turn diffs',JSON.stringify(reg.filter(({a,b})=>(b.good??39)-(a.good??39)>3)))
 console.log('Steady diffs',JSON.stringify(b.steady.map((x,i)=>[x.force,x.foot,x.side,a.steady[i].touches,x.touches,+((x.distance/a.steady[i].distance)*100).toFixed(1)])))
 assert.deepEqual(b.level,a.level)
 assert.ok(b.turns.filter(x=>!x.good).length<=a.turns.filter(x=>!x.good).length)
 assert.ok(med(b.turns.map(x=>x.good??39))<=med(a.turns.map(x=>x.good??39)))
 assert.ok(b.steady.every((x,i)=>x.distance>=.94*a.steady[i].distance))
 assert.ok([...b.steady,...b.turns].every(x=>!x.lost))
 assert.ok(b.steady.every((x,i)=>x.writes===a.steady[i].writes&&x.maxGap<.53))
 assert.ok(med(b.steady.filter(x=>x.force>=.49).map(x=>x.touches))<med(a.steady.filter(x=>x.force>=.49).map(x=>x.touches)))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
