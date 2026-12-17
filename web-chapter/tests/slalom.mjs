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
const report=await page.evaluate(()=>{
 const l=window.__lab,results=[]
 for(const [x,z,n] of [[.45,.38,26],[.55,.55,32],[.7,.45,24],[.6,.6,44],[.35,.65,36],[.8,.4,42],[.4,.4,18]]){
  l.reset();l.series(70,{x,z:0})
  const cuts=[]
  for(let i=0;i<6;i++){
   const sign=i%2?-1:1, t=l.snapshot().time
   const samples=l.series(n,{x,z:z*sign})
   const s=l.snapshot(),touch=s.contacts.find(h=>h.time>t)
   cuts.push({delay:touch?Math.round((touch.time-t)*1000):null,surface:touch?.surface,
    correct:s.ball.vz*sign>.2,gap:+Math.max(...samples.map(q=>q.gap)).toFixed(2)})
  }
  results.push({x,z,n,cuts})
 }
 return results
})
for(const r of report)console.log(r.n,r.cuts.map(c=>[c.delay,c.surface?.[0],+c.correct,c.gap].join('/')).join(' '))
console.log('correct',report.flatMap(r=>r.cuts).filter(c=>c.correct).length,errors)
writeFileSync(process.argv[2]||'/tmp/slalom.json',JSON.stringify(report,null,2))
if(errors.length||report.some(r=>r.cuts.some(c=>!c.correct||c.gap>.85||c.delay===null)))throw Error('slalom')
mkdirSync('captures/lab',{recursive:true})
await page.evaluate(()=>{const l=window.__lab;l.reset();l.advance(70,{x:.7,z:0})})
for(const [i,n] of [3,3,5,13,3,2,5,10].entries()){
 await page.evaluate(([i,n])=>window.__lab.advance(n,{x:.7,z:i<4?.45:-.45}),[i,n])
 await page.screenshot({path:'captures/lab/cut'+i+'.png'})
}
}finally{await browser.close();await server.close()}
