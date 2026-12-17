import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const proxy=process.env.TEST_PROXY ? {server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined
const b=await chromium.launch({executablePath:await binary.executablePath(),proxy,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:!!proxy})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const root=process.env.URL||'https://stp-atelier-master-v21.vercel.app/'
 const res=await page.goto(root+'?vue=visage&compare=1',{timeout:60000})
 assert.equal(res.status(),200)
 await page.waitForFunction(()=>window.lab?.mode===2,undefined,{timeout:60000})
 assert.equal(await page.locator('#ortho').getAttribute('aria-pressed'),'true')
 const cd=await page.context().newCDPSession(page)
 const send=(type,coords)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([x,y],id)=>({x,y,id}))})
 let before=await page.evaluate(()=>lab.distance)
 await send('touchStart',[[150,390],[240,390]])
 for(let w of [50,65,75,90])await send('touchMove',[[195-w,390],[195+w,390]])
 await send('touchEnd',[])
 const after=await page.evaluate(()=>lab.distance)
 assert.ok(after<before)
 await send('touchStart',[[140,390]])
 await send('touchMove',[[205,395]])
 await send('touchMove',[[260,395]])
 await send('touchEnd',[])
 assert.equal(await page.locator('#angle').evaluate(e=>e.selectedIndex),6)
 const glbs=await page.evaluate(async()=>{
  const cost=await (await fetch('cost.json')).json()
  const result={}
  for(let id of ['V2','V21']){
    const data=await (await fetch(id==='V2'?'Master-V2.glb':'Master-V21.glb')).arrayBuffer()
    const bytes=await crypto.subtle.digest('SHA-256',data)
    const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
    result[id]={hash,matches:hash===cost[id].sha256}
  }
  return result
 })
 assert.ok(glbs.V21.matches&&glbs.V2.matches)
 assert.deepEqual(errors,[])
 const out={root,status:res.status(),comparison:true,orthographic:true,before,after,rotated:true,glbs,errors}
 console.log(out); fs.writeFileSync('public-test.json',JSON.stringify(out,null,2))
}finally{await b.close()}
