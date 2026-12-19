import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,viewport:{width:844,height:390}})
 page.on('pageerror',e=>console.error(e.message))
 await page.goto(base+'lab.html?match=3v3&profil=1')
 await page.waitForSelector('#city-start')
 const meta=await page.evaluate(()=>{
  const gl=document.querySelector('#lab-world').getContext('webgl2')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
   load:performance.now(),bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0)}
 })
 await page.locator('#city-start').tap()
 await page.waitForTimeout(900)
 await page.evaluate(()=>window.__profile.begin(12))
 const cdp=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const l=await page.locator('.stp-stick').boundingBox()
 const stick={x:l.x+l.width*.5,y:l.y+l.height*.5,id:1}
 await send('touchStart',[stick])
 for(let i=0;i<16;i++){
  await send('touchMove',[{...stick,x:stick.x+13+i,y:stick.y+Math.sin(i*.48)*19}])
  await page.waitForTimeout(120)
 }
 await send('touchEnd',[])
 await page.waitForFunction(()=>window.__profile.read().done,null,{timeout:35000})
 const report=await page.evaluate(()=>window.__profile.read())
 assert(report.ms.frame.samples>0&&report.ms.city.samples>0)
 console.log(JSON.stringify({version:browser.version(),meta,report}))
}finally{await browser.close();await server.close()}
