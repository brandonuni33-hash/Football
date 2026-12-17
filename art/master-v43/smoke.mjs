import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const proxy=process.env.TEST_PROXY ? {server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined
const b=await chromium.launch({executablePath:await binary.executablePath(),proxy,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
let report=[]
try{
for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1280,height:840}]){
const page=await b.newPage({viewport,ignoreHTTPSErrors:!!proxy,hasTouch:true,isMobile:true,deviceScaleFactor:1})
let errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
const req=await page.goto(process.env.URL||'http://127.0.0.1:8430/',{timeout:60000})
console.log(req.status(),await page.title())
assert.equal(req.status(),200)
await page.waitForFunction(()=>window.lab,undefined,{timeout:60000})
const snap=async n=>{await page.waitForTimeout(160);await page.screenshot({path:'test-'+viewport.width+'-'+n+'.jpg',quality:90})}
const tap=async name=>await page.getByRole('button',{name,exact:true}).tap({timeout:8000})
const dist=()=>page.evaluate(()=>lab.distance)
const mode=async i=>await page.waitForFunction(i=>lab.mode===i,i,{timeout:30000})
await snap('open')
const wide=await dist()
await tap('Visage')
assert.ok(await dist()<wide*.3)
const head=await dist()
await tap('Zoom avant')
assert.ok(await dist()<head)
await tap('Zoom arrière')
await tap('Ortho')
await tap('Comparer')
await mode(2)
await snap('split')
await page.locator('#slider input').fill('69')
assert.equal(await page.locator('#slider').evaluate(e=>e.style.getPropertyValue('--p')),'69%')
await tap('V4.2')
await mode(0)
assert.equal(await page.evaluate(()=>lab.tris),235110)
await tap('V4.3')
await mode(1)
await tap('Cheveux')
await tap('Inspecter')
await page.getByText('Détail par élément').tap()
assert.ok((await page.locator('#metrics').textContent()).includes('Boucles'))
await page.getByText('Détail par élément').tap()
await page.locator('#mats button').first().tap()
await snap('stats')
await tap('Tout afficher')
await tap('Fermer')
await tap('Visage')
await tap('Référence')
await mode(3)
await page.waitForFunction(()=>document.querySelector('#refpic').naturalWidth===209)
await snap('ref')
await tap('Visage 2D')
await snap('portrait')
await tap('En pied')
await page.waitForFunction(()=>document.querySelector('#refpic').naturalWidth===1024)
await tap('V4.3')
for(const name of ['Visage','Argile','Maillage','Tenue','Main','Buste','Appuis','Joueur']){
 await tap(name)
 assert.equal(await page.getByRole('button',{name,exact:true}).getAttribute('aria-pressed'),'true')
}
for(let index of [1,2,3,4,5,0,7,8,9,10])await page.selectOption('#angle',{index})
await tap('Ortho')
await tap("Joueur")
await tap('360°')
await page.waitForTimeout(850)
const result=await page.evaluate(async()=>{
 let samples=[],prev=await new Promise(r=>requestAnimationFrame(r)),t0=prev
 do {
  let t=await new Promise(r=>requestAnimationFrame(r));samples.push(t-prev);prev=t
 }while(prev-t0<5000)
 samples.sort((a,b)=>a-b)
 const canvas=document.querySelector('canvas')
 return {tris:lab.tris,canvas:[canvas.width,canvas.height],ms:prev-t0,frames:samples.length,raf:1000*samples.length/(prev-t0),p95_ms:samples[Math.floor(.95*samples.length)],max_ms:samples.at(-1),meter:document.querySelector('#info').textContent}
})
assert.equal(result.tris,235110)
assert.deepEqual(errors,[])
console.log(result);report.push({viewport,result,errors});await page.close()
}
fs.writeFileSync('performance.json',JSON.stringify(report,null,2))
}finally{await b.close()}
