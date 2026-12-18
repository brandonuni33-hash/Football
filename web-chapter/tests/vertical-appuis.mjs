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
 for(const query of ['&micro=v1.2','']){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[query?'v12':'v13']=await page.evaluate(()=>{
   const l=window.__lab
   const take=(x,z,frames,fine=true,visible=false)=>{
    const a=l.snapshot(), trace=[]
    for(let i=0;i<frames;i++){l.series(1,{x,z,fine});const p=l.pose();const s=l.snapshot();trace.push({
     feet:p.feet,shown:visible?l.visibleAnkles():null,root:p.root,support:s.support,side:p.rhythmSide,phase:p.microPhase,w:p.microWeight,beats:p.beats,ankles:p.ankles,
     hits:s.contacts.length,plan:s.plan??null,free:s.bodyFree,ball:[s.ball.x,s.ball.z],shoulder:p.shoulder,
    })}
    const s=l.snapshot()
    return {travel:[s.p.x-a.p.x,s.p.z-a.p.z],ball:[s.ball.x-a.ball.x,s.ball.z-a.ball.z],hits:s.contacts.slice(a.contacts.length),
      speed:Math.hypot(s.p.vx,s.p.vz),beats:l.pose().beats,trace}
   }
   const noBall=()=>{l.reset();l.ballProbe(0,6.45,0,0)}
   // Scope order: the mechanics and the real skeleton, first with no ball
   // anywhere near the player. Only then repeat beside a stationary ball.
   noBall()
   const settled=take(0,0,170,true,true)
   const dirs={}
   for(const [name,x,z] of [['forward',.3,0],['back',-.3,0],['left',0,-.3],['right',0,.3],['diagonal',.212,.212]]){
    noBall();take(0,0,52)
    dirs[name]=take(x,z,100)
   }
   noBall()
   const blend=[take(.29,0,40),take(.44,0,30),take(.75,0,38),take(.31,0,35),take(0,0,40)]
   l.reset()
   const withBall=take(0,0,170,true,true)
   const slowNear=take(.27,.12,16)
   const go=take(.51,.06,47,false)
   l.reset()
   const incoming=[]
   for(const v of [3.8,8,14]){
    l.reset();take(0,0,36)
    const p=l.pose(),foot=p.feet.find(s=>s[1]<.116)
    l.ballProbe(.96,foot[2],-v,0)
    let saw=false
    for(let i=0;i<24;i++){l.series(1,{x:0,z:0,fine:true});saw ||= l.limbContacts().length>0}
    const result=l.snapshot()
    incoming.push({v,saw,passed:result.ball.x<p.root[0]-.35,dx:result.ball.x-p.root[0],dz:result.ball.z-foot[2],vx:result.ball.vx})
   }
   const detail=document.querySelector('#lab-world').dataset.actor
   return {settled,dirs,blend,withBall,slowNear,go,incoming,detail}
  })
 }
 const flat=(x)=>{
  const frames=x.trace.slice(16),y=frames.map(f=>f.feet.map(p=>p[1]))
  const min=[Math.min(...y.map(f=>f[0])),Math.min(...y.map(f=>f[1]))]
  const max=[Math.max(...y.map(f=>f[0])),Math.max(...y.map(f=>f[1]))]
  const groundDrift=[[],[]],raised=[[],[]],allRange=[[],[]]
  for(let i=1;i<frames.length;i++){
   const a=frames[i-1],b=frames[i]
   a.feet.forEach((f,j)=>{
    const [x,y,z]=f,[nx,ny,nz]=b.feet[j],step=Math.hypot(nx-x,nz-z)
    if(a.side===b.side&&a.side!== (j===0?1:-1)&&a.w>.91&&b.w>.91)groundDrift[j].push(step)
    if(y>.101&&ny>.101)raised[j].push(step)
    allRange[j].push(step)
   })
  }
  const cap=arr=>arr.map(x=>Math.max(0,...x))
  const ranges=frames[0].feet.map((_,j)=>[0,2].map(axis=>Math.max(...frames.map(f=>f.feet[j][axis]))-Math.min(...frames.map(f=>f.feet[j][axis]))))
  const shown=frames.filter(f=>f.shown?.length===2)
  const visibleRanges=shown.length?shown[0].shown.map((_,j)=>[0,1,2].map(axis=>
   Math.max(...shown.map(f=>f.shown[j][axis]))-Math.min(...shown.map(f=>f.shown[j][axis])))):null
  return {visibleRanges,travel:x.travel,ball:x.ball,hits:x.hits.length,speed:x.speed,beats:x.beats,peakLift:max.map((a,i)=>a-min[i]),
   supportAir:Math.max(...y.map(f=>Math.min(...f)))-.081,
   plantedDrift:cap(groundDrift),maxAirStep:cap(raised),maxHorizontal:cap(allRange),ranges,weight:frames.at(-1).w,
   shoulderDrift:Math.max(...frames.map(f=>f.shoulder[2]))-Math.min(...frames.map(f=>f.shoulder[2])),
  }
 }
 const stats=Object.fromEntries(Object.entries(all).map(([m,d])=>[m,{
  settled:flat(d.settled),dirs:Object.fromEntries(Object.entries(d.dirs).map(([n,s])=>[n,flat(s)])),blend:d.blend.map(flat),
  withBall:flat(d.withBall),slowNear:{hits:d.slowNear.hits.length},go:flat(d.go),incoming:d.incoming,
 }]))
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/micro-geometry.json',JSON.stringify({stats,err}))
 // Static side view rendered at measured peak; trailing and loaded foot visible.
 await page.evaluate(()=>{const l=window.__lab;l.reset();l.ballProbe(0,6.45,0,0);document.querySelector('#camera').click();l.advance(28,{x:0,z:0,fine:true})})
 await page.screenshot({path:'captures/lab/micro-without-ball.png'})
 await page.evaluate(()=>{const l=window.__lab;l.reset();l.advance(28,{x:0,z:0,fine:true})})
 await page.screenshot({path:'captures/lab/micro-with-ball.png'})
 console.log(JSON.stringify({stats,err},null,1))
 if(process.env.TUNE!=='1'){
  const n=stats.v13,p=stats.v12
  assert.equal(all.v13.detail,'astra')
  assert(n.settled.beats>=10&&n.settled.peakLift.every(y=>y>.028&&y<.070))
  assert(n.settled.ranges.flat().every(d=>d<.013),'no forward kick while stationary')
  assert(n.settled.visibleRanges.every(([x,y,z])=>y>.028&&Math.hypot(x,z)<.024),'rendered Astra boots rise vertically')
  assert(n.withBall.visibleRanges.every(([x,y,z])=>y>.028&&Math.hypot(x,z)<.024),'same alignment beside ball')
  assert(n.settled.supportAir<.008&&n.settled.shoulderDrift>.009)
  assert(n.settled.maxHorizontal[0]<p.settled.maxHorizontal[0]+.001)
  for(const [name,q] of Object.entries(n.dirs)){
   assert(q.weight>.90&&q.beats>7&&q.hits===0)
   assert(q.plantedDrift.every(d=>d<.012),name+' loaded boot slips')
   assert(q.supportAir<.020,name+' jumps')
   assert(q.speed<.60&&q.speed>.20)
  }
  assert(n.dirs.forward.travel[0]>.4&&n.dirs.back.travel[0]<-.4&&n.dirs.left.travel[1]<-.4&&n.dirs.right.travel[1]>.4)
  assert(n.dirs.diagonal.travel[0]>.28&&n.dirs.diagonal.travel[1]>.28)
  assert(n.blend[0].weight>.9&&n.blend[1].weight>.10&&n.blend[1].weight<.9&&n.blend[2].weight<.02&&n.blend[3].weight>.9)
  const transition=all.v13.blend.flatMap(x=>x.trace)
  for(let i=1;i<transition.length;i++) if(transition[i-1].w>.025||transition[i].w>.025){
   const a=transition[i-1].phase,b=transition[i].phase
   assert(((b-a+1)%1)<.114,'persistent oscillator during analog transitions')
  }
  assert(n.withBall.hits===0&&n.slowNear.hits===0&&Math.hypot(...n.withBall.ball)<.018)
  assert(n.go.hits>0)
  assert(n.incoming.every(r=>!r.passed)&&n.incoming.some(r=>r.saw))
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
