import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const cases=[
 ['neutre','front','normal',{x:0,z:0}],
 ['court','front','normal',{x:0,z:.28}],
 ['projeté','front','normal',{x:0,z:1}],
 ['opposé','front','normal',{x:0,z:-.69}],
 ['retrait','front','normal',{x:-.56,z:0}],
 ['gauche','left','normal',{x:.4,z:.4}],
 ['droite','right','normal',{x:.4,z:-.6}],
 ['dos','back','normal',{x:.6,z:0}],
 ['appuyé','front','fast',{x:.56,z:.2}],
 ['rebond','front','bounce',{x:0,z:.59}],
 ['protection','front','normal',{x:0,z:.8,shield:true}],
 ['tardif','front','normal',{x:0,z:.70},true],
]
const measured={},errors=[]
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto((process.env.LAB_URL||server.resolvedUrls.local[0]+'lab.html')+'?test&reception')
 await page.waitForFunction(()=>window.__lab)
 for (const [name,dir,service,input,late] of cases){
  measured[name]=await page.evaluate(({dir,service,input,late})=>{
   const l=window.__lab
   document.querySelector('#feed-side').value=dir
   document.querySelector('#feed-speed').value=service
   document.querySelector('#feed').click()
   let s
   const start=l.pose(),samples=[]
   for(let j=0;j<95;j++){
    s=l.series(1,late&&j<45?{x:0,z:0}:input)
    samples.push(l.pose())
    const result=l.snapshot()
    if(!result.receive.active){
     l.advance(1,{x:0,z:0})
     const camera=l.pose().camera
     const ballAfter=l.advance(17,{x:0,z:0}).ball
     return {receive:result.receive,contacts:result.contacts,player:result.p,ball:result.ball,resetCount:result.positionUpdates,
      start,samples,ballAfter,cameraTravel:Math.hypot(...camera.map((v,i)=>v-start.camera[i]))}
    }
   }
   throw new Error('Pending attempt')
  },{dir,service,input,late})
 }
 console.log(JSON.stringify(Object.fromEntries(Object.entries(measured).map(([k,v])=>[k,v.receive.report])),null,1))
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/oriented-results.json',JSON.stringify({measured,errors},null,2))
 if(process.env.TUNE!=='1'){
  for(const [name,res] of Object.entries(measured)){
   const r=res.receive.report
   assert(r,name+' no contact')
   assert(r.error<=.013&&r.alignment>.86,name+' physical contact')
   assert.equal(res.resetCount,1,name+' no teleport during trial')
  }
  assert.equal(measured.neutre.receive.report.kind,'Amorti')
  assert.equal(measured.court.receive.report.kind,'Court')
  assert.equal(measured['projeté'].receive.report.kind,'Projeté')
  assert(measured['projeté'].receive.report.speed>measured.court.receive.report.speed+.7)
  assert(measured.court.receive.report.vz>0&&measured['opposé'].receive.report.vz<0)
  assert(measured.retrait.receive.report.vx<0)
  assert.equal(measured.protection.receive.report.kind,'Protégé')
  assert(measured.tardif.receive.report.prep<.9,'late move changes preparation')
  assert(measured.neutre.receive.report.speed<.12,'neutral stops instead of pushing')
  assert(measured.neutre.receive.report.gap<.37,'contact under the body, not a reaching kick')
  assert(Math.hypot(measured.neutre.ballAfter.x-measured.neutre.player.x,measured.neutre.ballAfter.z-measured.neutre.player.z)<.38,'ball still at feet 300ms after impact')
  assert(measured.neutre.samples.every(s=>Math.hypot(s.root[0]-measured.neutre.start.root[0],s.root[1]-measured.neutre.start.root[1])<.001),'body does not lunge at neutral')
  assert(measured.neutre.cameraTravel<.001,'receive does not trigger a camera zoom')
  assert.equal(measured.retrait.receive.report.surface,'sole')
  assert.equal(measured.retrait.receive.report.gesture,'pull')
  assert.equal(measured.court.receive.report.gesture,'side')
  assert.equal(measured['opposé'].receive.report.gesture,'side')
  assert(Math.abs(measured.court.receive.report.vx)<Math.abs(measured.court.receive.report.vz)*.27)
  assert(Math.abs(measured['opposé'].receive.report.vx)<Math.abs(measured['opposé'].receive.report.vz)*.27)
  assert(measured.protection.receive.report.speed<measured.court.receive.report.speed,'protection keeps the ball close')
  assert.deepEqual(errors,[])
 }
 for(const [name,input] of [['cushion',{x:0,z:0}],['side',{x:0,z:.9}],['sole',{x:-.64,z:0}]]){
  await page.evaluate(input=>{
   document.querySelector('#feed-side').value='front'
   document.querySelector('#feed-speed').value='normal'
   document.querySelector('#feed').click()
   const l=window.__lab
   for(let t=0;t<90&&l.snapshot().receive.active;t++)l.series(1,input)
   l.advance(6,{x:0,z:0})
  },input)
  await page.screenshot({path:'captures/lab/oriented-'+name+'.png'})
 }
 await page.evaluate(()=>window.__lab.view())
 await page.screenshot({path:'captures/lab/first-touch.png'})
}finally{await browser.close();await server.close()}
