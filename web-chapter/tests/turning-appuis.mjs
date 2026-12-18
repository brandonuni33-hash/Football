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
 for(const query of ['&virage=v1.4','']){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[query?'v14':'v15']=await page.evaluate(()=>{
   const l=window.__lab
   const take=(x,z,frames,test={})=>{
    const a=l.snapshot(), trace=[]
    for(let i=0;i<frames;i++){
     l.series(1,{x,z,fine:true});const p=l.pose(),s=l.snapshot(),[left,right]=l.visibleAnkles()
     const c=Math.cos(p.yaw),sin=Math.sin(p.yaw)
     const span=(left[0]-right[0])*c-(left[2]-right[2])*sin
     trace.push({feet:[left,right],span,x:s.p.x,z:s.p.z,phase:p.microPhase,yaw:p.yaw,w:p.microWeight,beats:p.beats,side:p.rhythmSide,v:Math.hypot(s.p.vx,s.p.vz),ball:[s.ball.x,s.ball.z],hit:s.contacts.length})
    }
    const s=l.snapshot()
    return {travel:[s.p.x-a.p.x,s.p.z-a.p.z],contacts:s.contacts.slice(a.contacts.length),trace}
   }
   function prepare(withBall){
    l.reset()
    if(!withBall)l.ballProbe(0,6.45,0,0)
   }
   const moves={}
   for(const [k,x,z] of [['light',.22,0],['forward',.3,0],['back',-.3,0],['diagonal',.21,.21]]){
    prepare(false);take(0,0,30)
    moves[k]=take(x,z,110)
   }
   prepare(false);take(.29,0,36)
   const tight=[take(0,.29,15),take(-.29,0,17),take(0,-.29,19),take(.27,0,19),take(0,0,43)]
   const repeat=withBall=>{
    prepare(withBall);take(.6,.75,35)
    // Rounded stick waypoints based on the visible knob, then a neutral
    // hold. No private video or other identifying data is embedded.
    return [[.60,.75,6],[.26,.50,4],[-.22,.01,16],[-.14,-.07,8],[.01,0,6],
     [.23,.37,18],[.02,.25,15],[-.21,-.12,12],[-.35,-.17,11],[0,0,42]].map(([x,z,n])=>take(x,z,n))
   }
   const clip=repeat(false),clipBall=repeat(true)
   return {moves,tight,clip,clipBall,actor:document.querySelector('#lab-world').dataset.actor}
  })
 }
 const stat=(frames)=>{
  const y=frames.map(f=>f.feet.map(p=>p[1]))
  return {crossed:frames.filter(f=>f.span<-.024).length,lowWidth:frames.filter(f=>f.span<.06).length,
    maxCross:Math.min(...frames.map(f=>f.span)),lastWidth:frames.at(-1).span,
    lift:Math.max(...y.map(([a,b])=>Math.abs(a-b))),
    contacts:frames.at(-1).hit-frames[0].hit,beats:frames.at(-1).beats,w:frames.at(-1).w,
    maxYawPerFrame:Math.max(...frames.slice(1).map((f,i)=>Math.abs(Math.atan2(Math.sin(f.yaw-frames[i].yaw),Math.cos(f.yaw-frames[i].yaw))))),
  }
 }
 const stats=Object.fromEntries(Object.entries(all).map(([m,d])=>[m,{
  moves:Object.fromEntries(Object.entries(d.moves).map(([n,x])=>[n,stat(x.trace.slice(18))])),
  tight:stat(d.tight.flatMap(x=>x.trace)),clip:stat(d.clip.flatMap(x=>x.trace)),
  settled:stat(d.clip.at(-1).trace.slice(24)),clipBall:stat(d.clipBall.flatMap(x=>x.trace)),settledBall:stat(d.clipBall.at(-1).trace.slice(24)),
 }]))
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/turning-appuis.json',JSON.stringify({stats,err}))
 await page.evaluate(()=>{const l=window.__lab;l.reset();document.querySelector('#camera').click();l.advance(35,{x:.61,z:.76,fine:true});l.advance(19,{x:-.24,z:-.02,fine:true})})
 await page.screenshot({path:'captures/lab/appuis-v15-turn.png'})
 await page.evaluate(()=>{const l=window.__lab;l.reset();l.advance(36,{x:.30,z:0,fine:true})})
 await page.screenshot({path:'captures/lab/appuis-v15-moving.png'})
 console.log(JSON.stringify({stats,err},null,2))
 if(process.env.TUNE!=='1'){
  const a=stats.v15,b=stats.v14
  assert.equal(all.v15.actor,'astra')
  assert(a.moves.light.lift>b.moves.light.lift+.009)
  assert(a.moves.forward.lift>b.moves.forward.lift+.013)
  assert(a.moves.back.lift>b.moves.back.lift+.013)
  assert(a.moves.diagonal.lift>b.moves.diagonal.lift+.013)
  assert(a.tight.crossed<b.tight.crossed*.7)
  assert(a.clip.crossed===0&&a.clipBall.crossed===0&&b.clip.crossed>10&&b.clipBall.crossed>10)
  assert(a.settled.lastWidth>.12&&a.settledBall.lastWidth>.12)
  assert(a.clipBall.contacts===0)
  assert(a.clipBall.maxYawPerFrame<.19)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
