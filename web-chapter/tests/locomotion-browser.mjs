import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=process.env.LAB_URL||server.resolvedUrls.local[0]+'lab.html'
const url=(params={})=>{const u=new URL(base);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));return u.href}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
const errors=[],requests=[],results={}
page.on('pageerror',e=>errors.push(String(e)))
page.on('request',req=>requests.push(req.url()))
const captures=process.env.LOCO_CAPTURE
if(captures)mkdirSync(captures,{recursive:true})
const shot=async n=>{if(captures)await page.screenshot({path:captures+'/'+n+'.jpg',quality:90})}
const read=()=>page.evaluate(()=>window.__locomotion.read())
const poll=(f,args)=>page.waitForFunction(f,args,{timeout:15000})
try{
 // Selected through the actual Dribble Lab route, not a second application.
 await page.goto(url({test:'1'}));await poll(()=>window.__lab)
 const normal=await page.evaluate(()=>window.__lab.advance(40,{x:.38,z:0}))
 assert.ok(normal.positionUpdates>0&&normal.time>.5)
 await page.locator('#locomotion-switch').tap()
 await poll(()=>document.body.classList.contains('locomotion-lab')&&document.querySelector('#loading')?.hidden)
 assert.equal(await page.locator('#locomotion-switch').innerText(),'Lab de conduite')
 assert.equal(await page.locator('#lab-pad [data-act="sprint"]:visible').count(),0)
 await page.locator('#loco-config').tap()
 await page.locator('#loco-diag-toggle').check()
 assert(await page.locator('#loco-diagnostics').isVisible())
 await shot('01-reglages-paysage')
 const field=page.locator('#loco-maxSpeed')
 await field.evaluate(e=>{e.value='4.4';e.dispatchEvent(new Event('input',{bubbles:true}))})
 assert.equal(+await field.inputValue(),4.4)
 for(const id of ['loco-proc','loco-ik','loco-astra-ik','loco-floor']){
  await page.locator('#locomotion-panel summary').evaluate(e=>e.parentElement.open=true)
  await page.locator('#'+id).uncheck();assert(!await page.locator('#'+id).isChecked())
 }
 await page.locator('#loco-defaults').tap()
 assert.equal(+await field.inputValue(),5.12)
 for(const id of ['loco-proc','loco-ik','loco-astra-ik','loco-floor'])assert(await page.locator('#'+id).isChecked())
 await page.locator('#loco-variant').selectOption('a')
 assert(await page.locator('#loco-sliders').evaluate(e=>e.inert))
 await page.locator('#loco-variant').selectOption('b')
 await page.locator('#loco-close').tap()
 await shot('02-jeu-paysage')
 // Fixed-step motion and isolation, model and settings through the production build.
 requests.length=0
 await page.goto(url({'locomotion-lab':'1',test:'1'}));await poll(()=>window.__locomotion)
 const first=await read()
 assert.equal(first.physics,false);assert.equal(first.visibleBall,false)
 assert.ok(first.skin?.startsWith('stp-humanoid'))
 assert(!requests.some(r=>/rapier|limb-colliders/.test(new URL(r).pathname)),requests.join('\n'))
 const a0=await page.evaluate(()=>window.__locomotion.advance(1,{x:.075,z:0}))
 assert.ok(a0.p.vx>.04)
 const curves=await page.evaluate(()=>{const l=window.__locomotion,r=[]
  for(const vector of [[.25,0],[.55,0],[.6,.6],[0,-.55],[-.25,0]]){
   l.reset()
   const row=l.advance(40,{x:vector[0],z:vector[1]})
   r.push({vector,position:[row.p.x,row.p.z],speed:row.engine.speed,yaw:row.yaw,feet:row.feet})
  }return r
 })
 assert.ok(curves[0].position[0]>-9&&curves[3].position[1]<0&&curves[4].position[0]<-9)
 await shot('03-candidat-virage')
 results.root=curves.map(x=>({vector:x.vector,speed:+x.speed.toFixed(2),yaw:+x.yaw.toFixed(2)}))
 // Real touch, separate physics tick, same lab camera, OS-style touchCancel.
 await page.goto(url({'locomotion-lab':'1',test:'1','temps-reel':'1',diag:'1'}));await poll(()=>window.__locomotion)
 const cdp=await page.context().newCDPSession(page)
 const stick=await page.locator('#move-joystick').boundingBox(),target=await page.locator('.stp-stick-target').boundingBox()
 assert(stick&&target)
 const x=Math.round(stick.x+stick.width/2),y=Math.round(stick.y+stick.height/2)
 const touch=async (type,ox=0,oz=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x:x+ox,y:y+oz,id:1}]})
 const start=await read()
 await touch('touchStart');await touch('touchMove',Math.round(stick.width*.12),0)
 await poll(()=>window.__locomotion.read().p.vx>.09)
 const firstMove=await read()
 await touch('touchMove',0,-Math.round(stick.width*.32))
 await poll(()=>window.__locomotion.read().p.vz<-.5)
 await touch('touchCancel')
 await poll(()=>window.__locomotion.read().engine.speed===0)
 await poll(()=>window.__locomotion.read().fps>0)
 const stopped=await read()
 await page.waitForTimeout(120)
 assert.equal((await read()).p.z,stopped.p.z)
 assert.ok(firstMove.p.x>=start.p.x&&firstMove.latency>=0&&firstMove.latency<300)
 results.touch={skin:first.skin,firstMoveMs:firstMove.latency,softwareFps:stopped.fps,softwareFrameMs:stopped.frame}
 await shot('04-diagnostic-tactile')
 await page.locator('#loco-config').tap()
 await page.locator('#loco-diag-toggle').uncheck()
 assert(await page.locator('#loco-diagnostics').isHidden())
 const portrait=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1})
 await portrait.goto(url({'locomotion-lab':'1',test:'1'}))
 await portrait.waitForFunction(()=>window.__locomotion,{timeout:20000})
 await portrait.locator('#loco-config').tap()
 const b=await portrait.locator('#locomotion-panel').boundingBox(),v=portrait.viewportSize()
 assert(b&&v&&b.x>=0&&b.x+b.width<=v.width&&b.y+b.height<=v.height)
 if(captures)await portrait.screenshot({path:captures+'/05-reglages-portrait.jpg',quality:90})
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({scenarios:5,results,errors},null,2))
 if(captures)writeFileSync(captures+'/browser.json',JSON.stringify(results,null,2))
}finally{await browser.close();await new Promise(resolve=>server.httpServer.close(resolve))}
