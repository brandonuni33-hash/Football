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
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const both={}
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 for(const model of ['v6','adaptive']){
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&body=v1.1&dribble='+model)
  await page.waitForFunction(()=>window.__lab)
  both[model]=await page.evaluate(()=>{
   const l=window.__lab
   const run=(x,z,fine,frames,sprint=false)=>{
    const from=l.snapshot()
    const seq=l.series(frames,{x,z,fine,sprint})
    const after=l.snapshot(),events=after.contacts.slice(from.contacts.length)
    const velocity=after.p,dir=Math.hypot(x,z)||1
    return {travel:Math.hypot(after.p.x-from.p.x,after.p.z-from.p.z),
      forward:(velocity.vx*x+velocity.vz*z)/dir,speed:Math.hypot(velocity.vx,velocity.vz),
      gap:after.gap,max:Math.max(...seq.map(t=>t.gap)),failed:after.failed-from.failed,
      ball:[after.ball.x-from.ball.x,after.ball.z-from.ball.z],
      step:l.pose().footPlan,heading:l.pose().yaw,positions:after.positionUpdates,
      contacts:events.map(({side,surface,error,exit,intentionalFine,gap})=>({side,surface,error,exit,intentionalFine,gap}))}
   }
   const atRest=()=>{l.reset();return run(0,0,false,22)}
   const idle=atRest()
   const light=run(.148,0,true,35);const quiet=run(0,0,true,18);const restart=run(.26,0,true,44)
   atRest()
   const natural=run(.48,0,false,62)
   const fine=run(.32,0,true,66)
   const lateral=run(.15,.295,true,29)
   const second=run(.23,-.27,true,31)
   const burst=run(1,0,false,59,true)
   atRest()
   const ctrl=run(.34,0,true,39)
   const turn90=run(0,.37,true,49)
   const reverse=run(0,-.39,true,66)
   atRest()
   const sprint=run(1,0,false,70,true)
   const result={idle,light,quiet,restart,natural,fine,lateral,second,burst,ctrl,turn90,reverse,sprint}
   return {hero:document.querySelector('#lab-world').dataset.actor,result}
  })
 }
 const gesture=await page.evaluate(()=>{
  const l=window.__lab
  const touch=document.querySelector('[data-act=fine]')
  const sprint=document.querySelector('[data-act=sprint]')
  if(!touch||!sprint)throw Error('Missing touch actions')
  // DOM panel and debug frame through the ordinary entry point.
  const btn=document.querySelector('#dribble-tune'),panel=document.querySelector('#dribble-config')
  const initiallyHidden=panel.hidden
  btn.click()
  const slider=panel.querySelector('#tune-power');slider.value='1.23';slider.dispatchEvent(new Event('input',{bubbles:true}))
  const changed=l.tuning.power
  const debug=panel.querySelector('#dribble-debug');debug.click()
  l.reset();l.advance(35,{x:.38,z:.05,fine:true})
  const rendered=l.graphics()
  panel.querySelector('[data-reset]').click()
  const reset=l.tuning.power
  const closed=panel.querySelector('[data-close]');closed.click()
  const box=e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}}
  return {initiallyHidden,changed,reset,closed:panel.hidden,rendered,touch:box(touch),sprint:box(sprint),stick:box(document.querySelector('#move-joystick'))}
 })
 const cdp=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const p1={id:1,x:gesture.stick.x+gesture.stick.w*.105,y:gesture.stick.y}
 const p2={id:2,x:gesture.touch.x,y:gesture.touch.y}
 const p3={id:3,x:gesture.sprint.x,y:gesture.sprint.y}
 await send('touchStart',[p1]);await send('touchStart',[p1,p2])
 const secondThumb=await page.evaluate(()=>window.__lab.sample())
 await send('touchMove',[p1,{...p3,id:p2.id}])
 const sprintThumb=await page.evaluate(()=>window.__lab.sample())
 await send('touchCancel',[])
 await page.waitForFunction(()=>{const s=window.__lab.sample();return s.x===0&&!s.sprint&&!s.fine})
 const cancelled=await page.evaluate(()=>window.__lab.sample())
 const stats={both,gesture,secondThumb,sprintThumb,cancelled,errors}
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/adaptive-compare.json',JSON.stringify(stats,null,2))
 const flat=Object.fromEntries(Object.entries(both).map(([m,{result}])=>[m,Object.entries(result).map(([k,v])=>[k,...['travel','forward','gap','max'].map(x=>+v[x].toFixed(3)),v.contacts.map(e=>e.surface[0]+e.side+':'+e.exit.toFixed(2)).join(' '),v.failed])]))
 console.log(JSON.stringify({flat,gesture,secondThumb,sprintThumb,cancelled,errors},null,2))
 await page.evaluate(()=>{window.__lab.reset();window.__lab.advance(30,{x:.36,z:.07,fine:true})})
 await page.screenshot({path:'captures/lab/adaptive-touch.png'})
 await page.evaluate(()=>document.querySelector('#dribble-tune').click())
 await page.screenshot({path:'captures/lab/adaptive-tuning.png'})
 if(process.env.TUNE!=='1'){
  const a=both.adaptive.result,b=both.v6.result
  assert.equal(both.adaptive.hero,'astra')
  assert(a.idle.travel<.001&&a.light.travel>.025&&a.light.travel<b.light.travel*.5)
  assert(a.quiet.travel<.1&&a.restart.travel>.1)
  assert.equal(a.reverse.positions,1,'no teleport beyond initial placement')
  assert(a.fine.contacts.length>0&&a.lateral.contacts.length>0&&a.second.contacts.length>0)
  assert(a.lateral.ball[1]>.05&&a.second.contacts.some(e=>e.surface==='outside'))
  assert(a.turn90.contacts.some(e=>e.surface==='inside')&&a.reverse.ball[1]<-.1)
  assert(a.lateral.max<.68&&a.second.max<.65&&a.burst.max<1.12)
  assert(a.turn90.forward>.12&&a.reverse.forward>.16)
  assert(a.burst.speed>a.fine.speed*2&&a.burst.contacts.length>0)
  assert(Object.values(a).flatMap(x=>x.contacts).every(c=>c.error<=.013))
  assert(gesture.initiallyHidden&&gesture.closed&&gesture.changed>1.2&&gesture.reset===1)
  assert(gesture.touch.w>=44&&gesture.sprint.w>=44)
  assert(secondThumb.x>.1&&secondThumb.fine&&!secondThumb.sprint)
  assert(sprintThumb.x>.1&&sprintThumb.sprint&&!sprintThumb.fine)
  assert(cancelled.x===0&&!cancelled.sprint&&!cancelled.fine)
  assert.deepEqual(errors,[])
 }
}finally{await browser.close();await server.close()}
