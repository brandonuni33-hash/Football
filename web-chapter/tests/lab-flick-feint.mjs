import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const totals=[]
 for(const width of [667,932]){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width,height:430},deviceScaleFactor:1})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test'+(process.env.STP_STRIDE==='1'?'&canal=candidate&pack=course-appuis':''))
  await p.waitForFunction(()=>window.__lab,null,{polling:100})
  const cdp=await p.context().newCDPSession(p)
  const center=async(selector,id)=>{const b=await p.locator(selector).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id}}
  const j=await center('.stp-technical',2),l=await center('.stp-stick',1)
  const down=(pts)=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts})
  const move=(pts)=>cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts})
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const sample=()=>p.evaluate(()=>window.__lab.sample())
  for(const sign of [-1,1]){
   await p.evaluate(()=>window.__lab.reset())
   await down([j]);await move([{...j,x:j.x+sign*13}]);await up()
   const input=await sample()
   assert.equal(input.techFeint,sign)
   assert(!input.fine&&!input.fineTap)
   assert.equal((await sample()).techFeint,undefined,'une seule intention par flick')
   const result=await p.evaluate(input=>{
    const a=window.__lab,before=a.snapshot()
    a.series(3,input)
    const pose=a.pose(),live=a.snapshot()
    a.series(22,{x:0,z:0})
    const after=a.snapshot()
    return {lean:pose.feintLean,start:before.ball,end:after.ball,count:live.technical.bodyFeints,touches:after.contacts.length}
   },input)
   assert(result.lean*sign<-.28,JSON.stringify(result))
   assert.equal(result.count,1)
   assert.equal(result.touches,0)
   assert(Math.hypot(result.start.x-result.end.x,result.start.z-result.end.z)<.025)
   totals.push({width,sign,count:result.count,lean:+result.lean.toFixed(2)})
  }
  await p.evaluate(()=>window.__lab.reset())
  await down([l,j]);await move([{...l,x:l.x+26},j]);await p.waitForTimeout(82)
  const fine=await sample(); assert(fine.x>.18&&fine.fine&&!fine.techFeint)
  await move([{...l,x:l.x+26},{...j,x:j.x+15}])
  const both=await sample()
  assert(both.x>.18&&both.techFeint===1&&both.fineRelease&&!both.fine)
  await up()
  await p.evaluate(()=>window.__lab.reset())
  await down([l]);await move([{...l,x:l.x+95}])
  let sprint
  for(let i=0;i<9;i++)sprint=await sample()
  assert(sprint.sprint&&sprint.x>.94,'tenir le bord déclenche réellement le sprint automatique : '+JSON.stringify(sprint))
  await down([{...l,x:l.x+95},j])
  await move([{...l,x:l.x+95},{...j,x:j.x-15,y:j.y+7}])
  const sprintFlick=await sample()
  assert(sprintFlick.sprint&&sprintFlick.techFeint===-1)
  const running=await p.evaluate(input=>{
   const a=window.__lab
   const first=a.advance(1,input)
   a.series(10,{x:input.x,z:input.z,sprint:input.sprint,analogMovement:true})
   return {count:first.technical.bodyFeints,feet:a.pose().feintFeet,clip:a.astraBank().frame?.key}
  },sprintFlick)
  assert(running.count===1&&running.feet>.75&&running.clip==='feint',JSON.stringify(running))
  await up()
  await p.evaluate(()=>{window.__lab.controlOwner(false);window.__lab.controlPhase(false)})
  await down([j]);await move([{...j,x:j.x+15}]);await up()
  assert(!(await sample()).techFeint)
  await p.close()
 }
 console.log(JSON.stringify(totals,null,2))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
