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
 for(const dir of [-1,1])for(const kind of ['fake','hold','hard','sprint','mild']){
 l.reset();l.series(70,{x:.88,z:0})
 const z=dir*(kind==='hard'||kind==='sprint'?.86:kind==='mild'?.16:.45)
 l.series(6,{x:kind==='mild'?.85:.22,z,sprint:kind==='sprint'})
 const a=l.snapshot()
 const samples=l.series(22,kind==='fake'?{x:.46,z:-dir*.84}:{x:kind==='mild'?.85:.22,z,sprint:kind==='sprint'})
 const b=l.snapshot()
 rows.push({dir,kind,lean:a.shoulder,feints:b.feints,exit:+(b.ball.vz*dir).toFixed(2),gap:+Math.max(...samples.map(s=>s.gap)).toFixed(3)})
 }
 return rows
})
console.log(JSON.stringify(rows))
mkdirSync('captures/lab',{recursive:true})
await page.evaluate(()=>{let l=window.__lab;l.reset();l.advance(70,{x:.88,z:0})})
for(const [i,n] of [5,3,6,9].entries()){
 await page.evaluate(([i,n])=>window.__lab.advance(n,i<2?{x:.22,z:.45}:{x:.46,z:-.84}),[i,n])
 await page.screenshot({path:'captures/lab/lean'+i+'.png'})
}
if(errors.length||rows.some(r=>r.kind==='fake'?r.feints!==1||r.exit>=0:r.feints||r.exit<=0))throw Error('gesture')
}finally{await browser.close();await server.close()}
