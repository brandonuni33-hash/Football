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
await page.goto(server.resolvedUrls.local[0]+'lab.html?test')
await page.waitForFunction(()=>window.__lab)
const rows=await page.evaluate(()=>{
 const l=window.__lab,rows=[]
 for(const [x,z,n] of [[.55,.55,32],[.4,.4,18],[.6,.6,44],[.12,.84,22],[0,.65,26],[.7,.45,24]]){
  l.reset();l.series(70,{x:.7,z:0})
  const start=l.snapshot().contacts.length
  for(let i=0;i<8;i++){
   l.series(n,{x,z:i%2?z:-z})
   l.series(2,{x:0,z:0})
  }
  const s=l.snapshot()
  rows.push({x,z,n,contacts:s.contacts.slice(start).map(h=>h.surface[0]+(h.side===1?'G':'D')),peak:s.peakGap})
 }
 return rows
})
console.log(JSON.stringify(rows))
const l=await page.evaluate(()=>{let l=window.__lab;l.reset();l.advance(70,{x:.7,z:0});return l.advance(6,{x:.55,z:-.55})})
await page.screenshot({path:process.argv[2]||'captures/lab/inside.png'})
await page.click('#camera')
for(const [i,n] of [2,6,9,10,5,6].entries()){
 await page.evaluate(([i,n])=>window.__lab.advance(n,{x:.55,z:i<3?-.55:.55}),[i,n])
 await page.screenshot({path:'captures/lab/instep'+i+'.png'})
}
if(errors.length||rows.some(r=>r.contacts.some(c=>c[0]==='s')||!r.contacts.includes('iG')||!r.contacts.includes('iD')))throw Error('inside touches')
}finally{await browser.close();await server.close()}
