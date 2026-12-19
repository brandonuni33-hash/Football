import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(process.env.STP_STRIDE==='1'?'&canal=candidate&pack=course-appuis':''))
await page.waitForFunction(()=>window.__lab)
await page.click('#duel')
const result=await page.evaluate(()=>{
 const l=window.__lab
 l.reset()
 let s=l.snapshot(),lost
 for(let i=0;i<1200;i++){
  const x=s.ball.x-s.p.x,z=s.ball.z-s.p.z,d=Math.hypot(x,z)||1
  l.series(1,lost?{x:x/d,z:z/d,sprint:true}:{x:1,z:0})
  s=l.snapshot()
  if(!lost&&s.duel.steals)lost=s.time
  if(s.duel.recoveries)break
 }
 return {p:s.p.x,b:s.ball.x,lost,end:s.time,duel:s.duel,updates:s.positionUpdates}
})
console.log(result,errors)
if(errors.length||!result.duel.recoveries||result.updates!==1)throw Error('reprise')
}finally{await browser.close();await server.close()}
