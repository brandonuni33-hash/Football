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
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&joystick=fixe&commandes=simples'+(before?'&appui=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  const stick=page.locator('.stp-stick'),box=await stick.boundingBox()
  assert(box)
  const inset=await stick.evaluate(el=>parseFloat(getComputedStyle(el,'::after').left))
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5)
  await page.mouse.down()
  await page.mouse.move(box.x+box.width*(.5+.34*(.06+.94*.22)),box.y+box.height*.5)
  const input=await page.evaluate(()=>window.__lab.sample())
  assert(Math.abs(input.x-.22)<.023,JSON.stringify(input))
  if(!before)assert(Math.abs(box.width*.5-inset-.34*.22*box.width)<2)
  await page.mouse.up()
  results[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const walk=(x,z)=>{l.series(1,{x,z});return l.snapshot()}
   const metrics=(t,x,z,start)=>{
    const end=t.at(-1),f=t.findIndex(s=>((s.ball.x-start.ball.x)*x+(s.ball.z-start.ball.z)*z)>.013)
    const stride=t.slice(2).reduce((a,s,i)=>{const prev=t[i+1];return a+Math.max(0,(s.p.x-prev.p.x)*x+(s.p.z-prev.p.z)*z)*(Math.hypot(s.ball.vx,s.ball.vz)<.05?1:0)},0)
    return {f,dirFirst:end.contacts.slice(start.contacts.length)[0]?.surface,drift:stride,delta:(end.ball.x-start.ball.x)*x+(end.ball.z-start.ball.z)*z,
     lateral:Math.abs((end.ball.x-start.ball.x)*z-(end.ball.z-start.ball.z)*x),touches:end.contacts.length-start.contacts.length,
     max:Math.max(...t.map(s=>s.gap)),bootGap:Math.max(0,...end.contacts.slice(start.contacts.length).map(c=>c.bootGap)),failed:end.failed-start.failed,owner:end.carrier}
   }
   const runs={}
   for(const strength of [-1,1]){
    if(strength===1)document.querySelector('#foot').click()
    for(const tilt of [.08,.14,.21])for(const phase of [23,37,42,58,81])
     for(const [x,z] of [[0,1],[0,-1],[-1,0],[1,0],[.707,.707],[.707,-.707]]){
      l.reset()
      for(let i=0;i<phase;i++)walk(tilt,0)
      const start=l.snapshot()
      const trace=Array.from({length:48},()=>walk(x*tilt,z*tilt))
      const report=metrics(trace,x,z,start)
      const end=trace.at(-1),first=end.contacts[start.contacts.length]
      const contactFrame=trace.findIndex(t=>t.contacts.length>start.contacts.length)
      const firstStep=trace.findIndex(t=>(t.p.x-start.p.x)*x+(t.p.z-start.p.z)*z>.015)
      runs[[strength,tilt,phase,x,z]]={...report,firstStep,contactFrame,
       surface:first?.surface,foot:first?.side,expected:z===0?null:z*strength<0?'outside':'inside',
       extraWrites:end.positionUpdates-start.positionUpdates,
       lead:Math.max(...trace.slice(0,contactFrame<0?8:Math.min(8,contactFrame+1)).map(t=>((t.p.x-start.p.x)-(t.ball.x-start.ball.x))*x+((t.p.z-start.p.z)-(t.ball.z-start.ball.z))*z),0)}
     }
   }
   return {runs}

  })
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log(JSON.stringify(results,null,2))
 if(process.env.TUNE!=='1'){
 const a=results.after.runs,b=results.before.runs
 const group=(runs,x)=>Object.entries(runs).filter(([k])=>+k.split(',')[3]===x)
 const time=v=>v.f<0?48:v.f
 const percentile=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1]
 const sideA=group(a,0),sideB=group(b,0)
 const accuracy=g=>g.filter(([k,v])=>v.surface===v.expected&&v.foot===+k.split(',')[0]).length
 assert(accuracy(sideA)>accuracy(sideB))
 assert(percentile(sideA.map(([,v])=>time(v)),.90)<percentile(sideB.map(([,v])=>time(v)),.90))
 assert.deepEqual(group(a,-1),group(b,-1),'Exact half-turn replay must not change')
 for(const [key,v] of Object.entries(a)){
  assert(v.extraWrites===0,JSON.stringify([key,v]))
  assert(!(b[key].owner==='player'&&v.owner!=='player'),JSON.stringify([key,v]))
 }
 }
}finally{await browser.close();await server.close()}
