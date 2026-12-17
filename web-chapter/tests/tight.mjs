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
const data=await page.evaluate(()=>{
 const l=window.__lab,rows=[]
 for(const sprint of [false,true])for(const x of [0,.12,.27,.45])for(const z of [.48,.84])for(const n of [10,16,22,32,43]){
 l.reset();l.series(62,{x:.69,z:0})
 let peak=0,lost=0,longest=0
 for(let i=0;i<6;i++)for(const r of l.series(n,{x,z:i%2?-z:z,sprint})){
 peak=Math.max(peak,r.gap);lost=r.gap>1?lost+1:0;longest=Math.max(longest,lost)
 }
 rows.push({sprint,x,z,n,peak,longest})
 }
 return rows
})
for(const b of [false,true]){const rows=data.filter(r=>r.sprint===b);console.log(b,rows.filter(r=>r.longest>=12).length,Math.max(...rows.map(r=>r.peak)),rows.filter(r=>r.longest>=12).map(r=>[r.x,r.z,r.n].join('/')).join(' '))}
writeFileSync(process.argv[2]||'/tmp/tight.json',JSON.stringify(data))
if(errors.length)throw Error(errors.join())
}finally{await browser.close();await server.close()}
