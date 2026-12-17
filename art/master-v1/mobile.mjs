import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const proxy=process.env.TEST_PROXY ? {server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined
const b=await chromium.launch({executablePath:await binary.executablePath(),proxy,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
let report=[]
try{
for(const viewport of [{width:390,height:844},{width:844,height:390}]){
const page=await b.newPage({viewport,ignoreHTTPSErrors:!!proxy,hasTouch:true,isMobile:true,deviceScaleFactor:1})
let errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
let req=await page.goto(process.env.URL||'https://stp-atelier-master-a01.vercel.app/',{timeout:60000})
console.log(req.status(),await page.title())
assert.equal(req.status(),200)
await page.waitForFunction(()=>window.lab,undefined,{timeout:60000})
if(!process.env.URL)await page.screenshot({path:'mobile-'+viewport.width+'.jpg'})
for(let name of ['Visage','Argile','Maillage','Tenue','Main','Appuis','Joueur','360°']){
 const btn=page.getByText(name,{exact:true})
 await btn.tap();assert.equal(await btn.getAttribute('class'),'on')
}
await page.waitForTimeout(1400)
const result=await page.evaluate(async()=>{
 let samples=[],prev=await new Promise(r=>requestAnimationFrame(r)),t0=prev
 do {
  let t=await new Promise(r=>requestAnimationFrame(r));samples.push(t-prev);prev=t
 }while(prev-t0<5000)
 samples.sort((a,b)=>a-b)
 const canvas=document.querySelector('canvas')
 return {tris:lab.tris,canvas:[canvas.width,canvas.height],ms:prev-t0,frames:samples.length,raf:1000*samples.length/(prev-t0),p95_ms:samples[Math.floor(.95*samples.length)],max_ms:samples.at(-1),meter:document.querySelector('#stats').textContent}
})
assert.equal(result.tris,267262)
assert.deepEqual(errors,[])
console.log(result);report.push({viewport,result,errors});await page.close()
}
fs.writeFileSync('performance.json',JSON.stringify(report,null,2))
}finally{await b.close()}
