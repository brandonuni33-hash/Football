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
await page.click('#duel')
const rows=await page.evaluate(()=>{
 const l=window.__lab,rows=[]
 for(const n of [0,20,30,35,40,45,50,55,60,65,70,75]){
  l.reset()
  l.series(n,{x:.7,z:0})
  if(n)l.series(30,{x:.5,z:.78})
  l.series(150,{x:1,z:0})
  const s=l.snapshot();rows.push([n,s.result,s.p.x,s.gap])
 }
 l.reset();l.advance(40,{x:.7,z:0})
 return rows
})
console.log(rows,errors)
await page.screenshot({path:'captures/lab/duel.png'})
if(errors.length||rows[0][1]!=='Ballon intercepté'||!rows.some(r=>r[1]==='Défenseur éliminé'))throw Error('duel')
}finally{await browser.close();await server.close()}
