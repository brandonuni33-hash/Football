import {preview} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
const server=await preview({root:process.argv[2]||'.',preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 page.on('pageerror',console.error)
 await page.goto(server.resolvedUrls.local[0])
 await page.tap('#quick');await page.tap('#play')
 for(const [width,height] of [[844,390],[390,844],[667,375]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(2100)
  const data=await page.evaluate(()=>new Promise(resolve=>{
   let count=0,start
   function measure(t){
    if(!start)start=t
    else count++
    if(t-start<4800)return requestAnimationFrame(measure)
    const c=document.querySelector('#world')
    resolve({count,fps:Math.round(10000*count/(t-start))/10,buffer:[c.width,c.height],playing:!!document.querySelector('#score')})
   }
   requestAnimationFrame(measure)
  }))
  console.log(width,height,data)
 }
}finally{await b.close();server.httpServer.close()}
