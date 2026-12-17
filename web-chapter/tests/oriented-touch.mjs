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
   for(let j=0;j<90;j++){
    s=l.series(1,late&&j<36?{x:0,z:0}:input)
    const result=l.snapshot()
    if(!result.receive.active)return {receive:result.receive,contacts:result.contacts,player:result.p,ball:result.ball,resetCount:result.positionUpdates}
   }
   throw new Error('Pending attempt')
  },{dir,service,input,late})
 }
 console.log(JSON.stringify(measured,null,1))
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
  assert(measured.neutre.receive.report.speed<.35,'cushion remains close')
  assert(measured.protection.receive.report.speed<measured.court.receive.report.speed,'protection keeps the ball close')
  assert.deepEqual(errors,[])
 }
 await page.evaluate(()=>window.__lab.view())
 await page.screenshot({path:'captures/lab/first-touch.png'})
}finally{await browser.close();await server.close()}
