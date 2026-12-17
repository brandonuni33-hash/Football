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
await page.goto(server.resolvedUrls.local[0]+'lab.html')
await page.locator('#loading').waitFor({state:'hidden'})
await page.click('#duel')
await page.keyboard.down('ArrowRight')
console.log(await page.evaluate(async()=>{
 const dt=[],start=performance.now();let prev=start
 while(prev-start<5500){
 const t=await new Promise(r=>requestAnimationFrame(r));if(t>prev)dt.push(t-prev);prev=t
 }
 dt.sort((a,b)=>a-b)
 return {count:dt.length,fps:1000*dt.length/(prev-start),median:dt[Math.floor(dt.length/2)],p95:dt[Math.floor(dt.length*.95)],max:dt.at(-1),size:document.querySelector('canvas').width}
}))
if(errors.length)throw Error(errors.join())
}finally{await browser.close();await server.close()}
