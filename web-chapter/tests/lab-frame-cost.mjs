import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const samples=[]
 for(const mode of ['avant','mobile','mobile','avant']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:2})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&joystick=fixe&fps='+mode)
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra,null,{polling:100})
  const stats=await page.evaluate(()=>{
   const l=window.__lab
   const agg=xs=>{xs.sort((a,b)=>a-b);return {median:xs[Math.floor(xs.length*.5)],p95:xs[Math.ceil(xs.length*.95)-1]}}
   const result={}
   for(const behavior of ['lateral','sprint']){
    l.reset();const tick=[],draw=[]
    for(let i=0;i<158;i++){
     const vel=behavior==='sprint'?{x:1,z:0,sprint:true}:{x:.16*Math.cos(i*.022),z:.16*Math.sin(i*.022)}
     const a=performance.now();l.series(1,vel);const b=performance.now();l.view();const c=performance.now()
     if(i>36){tick.push(b-a);draw.push(c-b)}
    }
    result[behavior]={tick:agg(tick),draw:agg(draw)}
   }
   return {graphics:l.graphics(),result}
  })
  samples.push({mode,stats})
  await page.close()
 }
 console.log(JSON.stringify({environment:'Chromium Desktop SwiftShader. Javascript wall time and WebGL submission; not iPhone FPS.',samples},null,2))
}finally{await browser.close();await server.close()}
