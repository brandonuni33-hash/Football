import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const middle=a=>a.length?a[Math.floor(a.length/2)]:0
function summary(s){
 const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
 const yaw=s.map((r,i)=>i?angle(r.yaw,s[i-1].yaw):0)
 const change=yaw.slice(1).map((w,i)=>Math.abs(w-yaw[i])).sort((a,b)=>a-b)
 const foot=s.flatMap((r,i)=>!i?[]:r.feet.map((p,j)=>Math.hypot(...p.map((x,k)=>x-s[i-1].feet[j][k])))).sort((a,b)=>a-b)
 const shoulder=s.slice(1).map((r,i)=>Math.hypot(...r.shoulder.map((x,k)=>x-s[i].shoulder[k]))).sort((a,b)=>a-b)
 const pick=(a,percent)=>a[Math.min(a.length-1,Math.floor(a.length*percent))]??0
 return {signedTurn:yaw.reduce((a,b)=>a+b,0),absoluteTurn:yaw.reduce((a,b)=>a+Math.abs(b),0),maxYawStep:Math.max(...yaw.map(Math.abs)),
  turnAccelerationP95:pick(change,.95),turnAccelerationMedian:middle(change),footP95:pick(foot,.95),shoulderStepP95:pick(shoulder,.95),distance:s.slice(1).reduce((a,r,i)=>a+Math.hypot(r.root[0]-s[i].root[0],r.root[1]-s[i].root[1]),0)}
}

const errors=[],results={}
mkdirSync('captures/lab',{recursive:true})
try{
 for(const v of ['v3','v4']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:2})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&locomotion='+v)
  await page.waitForFunction(()=>window.__lab)
  const data=await page.evaluate(()=>{
   const l=window.__lab
   const warm=(x,n)=>{l.reset();l.series(n,{x,z:0})}
   const run=(n,input)=>Array.from({length:n},(_,i)=>{
    l.series(1,input(i));return l.pose()
   })
   const results={}
   warm(.66,75); results.slalom=run(140,i=>({x:.32,z:Math.sin(i/15)*.71}));results.slalomEnd=l.snapshot()
   warm(.63,78);results.pivot=run(75,()=>({x:-.67,z:0}));results.pivotEnd=l.snapshot()
   warm(.45,65);results.circle=run(272,i=>{const a=i*.026;return {x:.44*Math.cos(a),z:.44*Math.sin(a)}});results.circleEnd=l.snapshot()
   return results
  })
  const reported={}
  for(const key of ['pivot','slalom','circle']){
   const s=data[key+'End'];reported[key]={...summary(data[key]),contacts:s.contacts.length,gap:s.gap,
    pivotSurface:s.contacts.find(h=>h.pivot)?.surface??null,maxContactError:Math.max(...s.contacts.map(h=>h.error))}
  }
  await page.locator('#quality').tap()
  await page.evaluate(()=>window.__lab.view())
  const fluid=await page.evaluate(()=>window.__lab.graphics())
  await page.locator('#quality').tap()
  await page.evaluate(()=>window.__lab.view())
  const sharp=await page.evaluate(()=>window.__lab.graphics())
  reported.graphics={fluid,sharp}
  results[v]=reported
  await page.screenshot({path:'captures/lab/body-steering-'+v+'.png'})
  await page.close()
 }
 console.log(JSON.stringify({results,errors},null,2))
 writeFileSync('captures/lab/body-steering.json',JSON.stringify({results,errors},null,2))
 if(process.env.TUNE!=='1'){
  assert.deepEqual(errors,[])
  assert(results.v4.circle.signedTurn<-Math.PI*1.76,'circle can pass through all four quadrants')
  assert(results.v4.circle.absoluteTurn-Math.abs(results.v4.circle.signedTurn)<.55,'circle has almost no counter-rotation')
  assert(results.v4.pivot.turnAccelerationP95<results.v3.pivot.turnAccelerationP95,'quieter half-turn')
  assert(results.v4.circle.turnAccelerationP95<results.v3.circle.turnAccelerationP95,'quieter full turn')
  assert(results.v4.slalom.turnAccelerationP95<results.v3.slalom.turnAccelerationP95,'lower high-percentile abruptness')
  for(const k of ['slalom','pivot','circle']){
   assert(results.v4[k].contacts===results.v3[k].contacts,k+' contact cadence')
   assert(results.v4[k].maxContactError<=.013,k+' physical contacts')
  }
  const {fluid,sharp}=results.v4.graphics
  assert(fluid.width*fluid.height<sharp.width*sharp.height*.6)
  assert(fluid.calls<=sharp.calls&&fluid.triangles<sharp.triangles)
 }
}finally{await browser.close();await server.close()}
