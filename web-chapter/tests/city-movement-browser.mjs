import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const remote=process.env.STP_VERIFY_URL
const server=remote?null:await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=new URL(remote??'lab.html?match=3v3',server?.resolvedUrls.local[0])
base.searchParams.set('test','1')
const browser=await chromium.launch({executablePath:await binary.executablePath(),...(remote&&process.env.HTTPS_PROXY&&{proxy:{server:process.env.HTTPS_PROXY}}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,ignoreHTTPSErrors:true,viewport:{width:844,height:390}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 // Reproducible simulation ticks; the real touchscreen events still pass through Controls.
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 assert.equal((await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:45000})).status(),200)
 await page.waitForFunction(()=>window.__lab,null,{polling:100,timeout:30000})
 await page.locator('#city-start').tap()
 const cdp=await page.context().newCDPSession(page)
 const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const b=await page.locator('#lab-pad .stp-stick-target').boundingBox()
 const touch={x:b.x+b.width/2,y:b.y+b.height/2,id:1}
 const move=(dx,dz=0)=>send('touchMove',[{...touch,x:touch.x+dx,y:touch.y+dz}])
 const reset=withBall=>page.evaluate(withBall=>{
  const lab=window.__lab
  lab.reset()
  if(!withBall)lab.ballProbe(14,6,0,0)
 },withBall)
 const sample=n=>page.evaluate(n=>{
  const a=window.__lab, points=[]
  for(let i=0;i<n;i++){
   const input=a.sample(),s=a.series(1,input)[0],p=a.continuityPose()
   points.push({v:s.pace,owner:a.city().owner,m:Math.hypot(input.x,input.z),
    sprint:input.sprint,phase:p.phase,root:p.root,feet:p.feet,
    mix:a.astraBank().frame?.runBlend??0})
  }
  return points
 },n)
 for(const withBall of [false,true]){
  const values=[]
  for(const px of [14,28,37,46,53,55,57,60]){
   await reset(withBall)
   await send('touchStart',[touch]);await move(px)
   const points=await sample(40), last=points.at(-1)
   await send('touchEnd')
   assert.equal(last.owner,withBall?0:-1)
   assert(points.every(p=>Number.isFinite(p.v)&&p.feet.every(f=>f.every(Number.isFinite))))
   assert(points.slice(1).every((p,i)=>(p.phase-points[i].phase+1)%1<.10),'phase reset or discontinuity')
   values.push(last)
  }
  assert(values.slice(1).every((x,i)=>x.v>values[i].v+.09),'pace must increase on each step')
  assert(values[3].v>2.65&&values[3].v<3.25,'intermediate run missing')
  assert(values[4].v>3.9&&values[4].v<4.4,'acceleration did not start before the rim')
  assert(!values[4].sprint&&values[4].mix>.25&&values[4].mix<.9,'pose should already be blending before latch')
  assert(values.at(-1).sprint&&values.at(-1).v>4.9&&values.at(-1).v<5.2)
  console.log(withBall?'Conduite':'Sans ballon',values.map(p=>[p.m,p.v,p.mix].map(v=>+v.toFixed(2))))
 }
 await reset(false)
 await send('touchStart',[touch])
 await move(37);const first=(await sample(28)).at(-1)
 await move(0,-37);const turn=(await sample(28)).at(-1)
 await send('touchEnd')
 const stopped=(await sample(28)).at(-1)
 assert(turn.root[1]<first.root[1]-.45,'must follow a lateral turn')
 assert(stopped.v<.05,'must stop after release')
 assert.deepEqual(errors,[])
 console.log('Virage latéral et arrêt après relâchement : OK')
}finally{await browser.close();await server?.close()}
