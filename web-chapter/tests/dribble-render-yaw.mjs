import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
 // Use mobile portrait, as in the actual recording. Run the normal animation
 // loop, unlike the tests which advance only the deterministic physics steps.
 const page=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 const base=server.resolvedUrls.local[0]
 await page.goto(base+'lab.html?test&trace')
 await page.waitForFunction(()=>window.__renderTrace?.length>5)
 // Three.js repro in the same Vite graph, without screen recording or FPS.
 const proof=await page.evaluate(async()=>{
  const {Object3D,Vector3}=await import('/node_modules/.vite/deps/three.js')
  const {poseBuffer}=await import('/src/pose-buffer.ts')
  const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
  function travel(useBuffer){
   const o=new Object3D(), buf=useBuffer?poseBuffer(o):null, out=[]
   for(const angleY of [0,.9,1.56,1.58,2.0,2.7,Math.PI,3.8,4.73,5.5,6.18,7.8]){
    for(let i=0;i<8;i++){
     if(buf)buf.save()
     o.rotation.y=angleY
     if(buf)buf.display(1)
     const dir=new Vector3(0,0,1).applyQuaternion(o.quaternion)
     const actual=Math.atan2(dir.x,dir.z)
     out.push(angle(angleY,actual))
     if(buf)buf.restore()
     else o.quaternion.copy(o.quaternion.clone())
    }
   }
   return {wrong:out.filter(x=>x>.1).length,max:Math.max(...out)}
  }
  return {old:travel(false),fixed:travel(true)}
 })
 assert(proof.old.wrong>10)
 assert.equal(proof.fixed.wrong,0)
 const phases=[]
 for(const key of ['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']){
   await page.locator('#reset').click()
   const start=await page.evaluate(()=>performance.now())
   await page.keyboard.down(key)
   await page.waitForTimeout(1500)
   await page.keyboard.up(key)
   const release=await page.evaluate(()=>performance.now())
   await page.waitForFunction(release=>{
    const f=window.__renderTrace.slice(-7)
    return f.length===7&&f.every(t=>t.at>release+350&&t.neutral&&Math.hypot(t.vx,t.vz)<.12)
   },release,{timeout:8500})
   phases.push(await page.evaluate(({start,release,key})=>({
    key,release,frames:window.__renderTrace.filter(t=>t.at>start)
   }),{start,release,key}))
 }
 const rad=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
 const summary=phases.map(({key,release,frames})=>{
  const dif=frames.slice(1).map((f,i)=>rad(f.yaw,frames[i].yaw))
  const idleRecent=frames.filter(f=>f.at>release+350&&f.neutral&&Math.hypot(f.vx,f.vz)<.12).slice(-8)
  const idleSteps=idleRecent.slice(1).map((f,i)=>rad(f.yaw,idleRecent[i].yaw))
  return {key,frames:frames.length,idle:idleRecent.length,maxFrameAngle:Math.max(0,...dif),maxIdleAngle:Math.max(0,...idleSteps),targetYaw:idleRecent.at(-1)?.yaw}
 })
 console.log(JSON.stringify({proof,summary,errors},null,2))
 for(const s of summary){
  assert(s.frames>=8,s.key)
  assert(s.maxFrameAngle<Math.PI*.61,s.key+' face/back flip in the live animation loop')
  assert(s.idle>=6,s.key+' idle sampling')
  assert(s.maxIdleAngle<.35,s.key+' stationary rotation')
 }
 assert(summary.some(x=>Math.abs(x.targetYaw)>2.0),'turn past 90° actually exercised')
 assert.deepEqual(errors,[])
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/render-yaw.json',JSON.stringify({proof,summary,errors},null,2))
}finally{await browser.close();await server.close()}
