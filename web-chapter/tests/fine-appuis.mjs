import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const url=server.resolvedUrls.local[0]+'lab.html?test&micro=v1.2'
 const all={}
 for(const query of ['&appuis=v1','']){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[query?'v1':'v11']=await page.evaluate(()=>{
   const l=window.__lab
   const fine={x:0,z:0,fine:true}
   const still={x:0,z:0}
   l.reset()
   const initial=l.snapshot(),frames=[]
   for(let i=0;i<154;i++){l.series(1,fine);const p=l.pose();frames.push({feet:p.feet,support:l.snapshot().support,beats:p.beats,shoulder:p.shoulder,collisions:l.limbContacts()})}
   const held=l.snapshot()
   const after=l.advance(18,{x:.38,z:.13,fine:true})
   const restart=l.advance(60,still)
   const soles=[]
   for(const brake of [false,true])for(const x of [.36,.58,.84]){
    l.reset();l.series(41,{x,z:0})
    const cut=l.snapshot().time
    const sample=l.advance(80,{...still,brake})
    soles.push({brake,x,contacts:sample.contacts.filter(e=>e.time>cut&&e.surface==='sole').length})
   }
   const collision=[]
   for(const v of [3.8,8,14]){
    l.reset();l.series(35,fine)
    const p=l.pose()
    const foot=p.feet.find(s=>s[1]<.116)
    // In this reset pose the actor faces along x, so approach the weighted
    // boot down its own line. The inactive training service is not involved.
    l.ballProbe(.96,foot[2],-v,0)
    let saw=false,minDepth=0
    for(let i=0;i<24;i++){
     l.series(1,fine)
     for(const c of l.limbContacts()){saw=true;minDepth=Math.min(minDepth,c.dist)}
    }
    const result=l.snapshot()
    collision.push({v,saw,minDepth,passed:result.ball.x<p.root[0]-.35,dx:result.ball.x-p.root[0],dz:result.ball.z-foot[2],vx:result.ball.vx})
   }
   return {initial,held,after,restart,frames,soles,collision}
  })
 }
 // Use the physical pitch + rig in the real renderer and show a fleeting lifted boot.
 mkdirSync('captures/lab',{recursive:true})
 await page.evaluate(()=>{window.__lab.reset();document.querySelector('#camera').click();window.__lab.advance(26,{x:0,z:0,fine:true})})
 await page.screenshot({path:'captures/lab/fine-ready-standing.png'})
 await page.keyboard.down('F1')
 const key=await page.evaluate(()=>window.__lab.sample())
 await page.keyboard.up('F1')
 const releasedKey=await page.evaluate(()=>window.__lab.sample())
 const stats=Object.fromEntries(Object.entries(all).map(([v,d])=>[v,{
  beats:d.frames.at(-1).beats,travel:Math.hypot(d.held.p.x-d.initial.p.x,d.held.p.z-d.initial.p.z),
  ballDrift:Math.hypot(d.held.ball.x-d.initial.ball.x,d.held.ball.z-d.initial.ball.z),
  contacts:d.held.contacts.length,highest:d.frames.map(f=>f.feet).reduce((a,f)=>[Math.max(a[0],f[0][1]),Math.max(a[1],f[1][1])],[0,0]),
  lowestSupport:Math.min(...d.frames.map(f=>Math.min(f.feet[0][1],f.feet[1][1]))),
  highestSupport:Math.max(...d.frames.map(f=>Math.min(f.feet[0][1],f.feet[1][1]))),
  restart:d.after.p.vx,steps:d.soles,collision:d.collision,
 }]))
 console.log(JSON.stringify({stats,key,releasedKey,err},null,2))
 writeFileSync('captures/lab/fine-ready-results.json',JSON.stringify({all,stats,err}))
 if(process.env.TUNE!=='1'){
  const n=stats.v11
  assert(n.beats>=10&&n.beats<=14)
  assert(n.highest.every(h=>h>.126&&h<.18), 'both boots visibly lift')
  assert(n.highestSupport<.105,'one support foot stays down')
  assert(n.travel<.01&&n.contacts===0&&n.ballDrift<.018,'feet move, not the player or the ball')
  assert(n.restart>.2&&n.steps.every(s=>s.contacts===0))
  assert(n.collision.every(c=>!c.passed),'direct shots at the planted shoe do not tunnel')
  assert(n.collision.some(c=>c.saw),'solver sees ball/limb contacts, independent of intentional touch planner')
  assert(key.fine&&!releasedKey.fine)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
