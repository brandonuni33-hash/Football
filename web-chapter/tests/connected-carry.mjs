import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const results={}
 for(const before of [true,false]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&liaison=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  results[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const walk=(x,z)=>{l.series(1,{x,z});return l.snapshot()}
   const metrics=(t,x,z,start)=>{
    const end=t.at(-1),f=t.findIndex(s=>((s.ball.x-start.ball.x)*x+(s.ball.z-start.ball.z)*z)>.013)
    const stride=t.slice(2).reduce((a,s,i)=>{const prev=t[i+1];return a+Math.max(0,(s.p.x-prev.p.x)*x+(s.p.z-prev.p.z)*z)*(Math.hypot(s.ball.vx,s.ball.vz)<.05?1:0)},0)
    return {f,drift:stride,delta:(end.ball.x-start.ball.x)*x+(end.ball.z-start.ball.z)*z,
     lateral:Math.abs((end.ball.x-start.ball.x)*z-(end.ball.z-start.ball.z)*x),touches:end.contacts.length-start.contacts.length,
     max:Math.max(...t.map(s=>s.gap)),bootGap:Math.max(0,...end.contacts.slice(start.contacts.length).map(c=>c.bootGap)),failed:end.failed-start.failed,owner:end.carrier}
   }
   l.reset()
   const outside=Array.from({length:80},()=>walk(.48,0)).at(-1)
   l.reset()
   const sprint=l.advance(80,{x:.92,z:0,sprint:true})
   const directions={}
   for(const a of [.06,.11,.17,.215])for(const [x,z] of [[1,0],[0,1],[0,-1],[-1,0],[.707,.707]]){
    l.reset();for(let i=0;i<42;i++)walk(a,0)
    const start=l.snapshot()
    const trace=Array.from({length:75},()=>walk(x*a,z*a))
    directions[[a,x,z]]=metrics(trace,x,z,start)
   }
   const footUse={}
   for(const [k,side] of [['right',-1],['left',1]]){
    if(k==='left')document.querySelector('#foot').click()
    const totals=[]
    for(const tilt of [.08,.14,.20]){
     l.reset();const straight=Array.from({length:185},()=>walk(tilt,0)).at(-1)
     totals.push({strong:straight.contacts.filter(c=>c.side===side).length,count:straight.contacts.length,edges:straight.contacts.filter(c=>c.surface==='inside'||c.surface==='outside').length,owner:straight.carrier})
    }
    footUse[k]=totals
   }
   document.querySelector('#foot').click()
   const collisions=[3.8,8,14].map(speed=>{
    l.reset();for(let i=0;i<35;i++)l.series(1,{x:0,z:0,fine:true})
    const pose=l.pose(),foot=pose.feet.find(p=>p[1]<.116)
    l.ballProbe(.96,foot[2],-speed,0)
    let impact=false
    for(let i=0;i<24;i++){
     l.series(1,{x:0,z:0,fine:true})
     impact ||= l.limbContacts().some(c=>c.part==='boot'&&c.impulse>0)
    }
    const ball=l.snapshot().ball
    return {speed,impact,passed:ball.x<pose.root[0]-.35,vx:ball.vx}
   })
   return {directions,collisions,footUse,unchanged:[outside.ball,sprint.ball]}
  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log(JSON.stringify(results,null,2))
 if(process.env.TUNE!=='1'){
 const a=results.after,b=results.before
 assert.deepEqual(a.unchanged,b.unchanged)
 for(const [k,v] of Object.entries(a.directions)){
  const reverse=k.split(',')[1]==='-1'
  assert(v.owner==='player'&&v.delta>(reverse?.007:.065)&&v.f>=0&&v.f<30&&v.max<.43&&v.failed===0&&v.bootGap<=.01001,JSON.stringify([k,v]))
 }
 for(const reports of Object.values(a.footUse)){
  assert(reports.every(r=>r.owner==='player'&&r.count>3&&r.edges===r.count))
  assert(reports.reduce((s,r)=>s+r.strong,0)/reports.reduce((s,r)=>s+r.count,0)>=.87,JSON.stringify(reports))
 }
 assert(a.collisions.every(c=>c.impact&&!c.passed))
 assert(Object.values(a.directions).reduce((s,v)=>s+v.f,0)<Object.values(b.directions).reduce((s,v)=>s+(v.f<0?75:v.f),0))
 }
}finally{await browser.close();await server.close()}
