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
await page.goto(server.resolvedUrls.local[0]+'lab.html?test&dribble='+(process.env.DRIBBLE_MODEL||'v6'))
await page.waitForFunction(()=>window.__lab)
const snapshots=await page.evaluate(()=>{
 const l=window.__lab,tests={}
 function sample(name,segments){
   l.reset()
   const trace=[]
   for(const [frames,input] of segments){
    for(let i=0;i<frames;i+=45){const s=l.advance(Math.min(frames-i,45),input);trace.push({time:+s.time.toFixed(2),gap:+s.gap.toFixed(2),vx:+s.p.vx.toFixed(1),bx:+s.ball.vx.toFixed(1),hits:s.contacts.length,plan:s.plan})}
   }
   tests[name]={...l.snapshot(),trace}
 }
 sample('walk',[[300,{x:.38,z:0}]])
 sample('jog',[[300,{x:.7,z:0}]])
 sample('run',[[240,{x:1,z:0}]])
 sample('sprint',[[216,{x:1,z:0,sprint:true}]])
 sample('turn',[[90,{x:.65,z:0}],[96,{x:.4,z:.55}],[90,{x:.65,z:-.35}]])
 sample('outside',[[16,{x:.5,z:0}],[96,{x:.38,z:.6}],[90,{x:.48,z:-.65}]])
 sample('stop',[[96,{x:.45,z:0}],[40,{x:0,z:0,brake:true}],[60,{x:.45,z:0}]])
 for(const x of [.38,.7,1])for(const n of [65,81,96,109])sample('pivot'+x+'_'+n,[[n,{x,z:0}],[125,{x:-x,z:0}]])
 for(const n of [65,81,96,109])sample('sprintPivot'+n,[[n,{x:1,z:0,sprint:true}],[125,{x:-1,z:0,sprint:true}]])
 return tests
})
const series=await page.evaluate(()=>{const l=window.__lab;l.reset();return l.series(240,{x:1,z:0}).slice(60)})
const cycles=[...new Set(series.map(s=>s.count))].slice(1,-1).map(n=>{
 const samples=series.filter(s=>s.count===n)
 const gaps=samples.map(s=>s.gap)
 return {range:Math.max(...gaps)-Math.min(...gaps),minSpeed:Math.min(...samples.map(s=>s.v)),side:samples[0].z}
})
console.log('cycles',JSON.stringify(cycles))
if(cycles.length<3||cycles.some(c=>c.range<.13||c.minSpeed<1))throw Error('roll and catch')
mkdirSync('captures/lab',{recursive:true})
writeFileSync('captures/lab/results.json',JSON.stringify({snapshots,cycles,errors},null,2))
for(const [k,s] of Object.entries(snapshots))console.log(k,JSON.stringify({gap:s.gap,peakGap:s.peakGap,fail:s.failed,contacts:s.contacts.map(h=>[+h.time.toFixed(2),h.side,h.surface,+h.error.toFixed(4)]),trace:s.trace.map(a=>[a.time,a.gap,a.vx,a.bx,a.hits])}))
await page.click('#foot')
const left=await page.evaluate(()=>{window.__lab.reset();return window.__lab.advance(200,{x:.7,z:0})})
if(left.contacts.filter(h=>h.side===1).length<left.contacts.length*.75)throw Error('left foot')
await page.click('#foot')
const frame=Math.round(snapshots['pivot0.7_96'].contacts.find(h=>h.pivot).time*60)
await page.evaluate(frame=>{const l=window.__lab;l.reset();l.advance(96,{x:.7,z:0});l.advance(frame-96,{x:-.7,z:0})},frame)
if(!process.env.SKIP_CAPTURES)await page.screenshot({path:'captures/lab/mobile.png'})
for(const n of [4,9,16]){
 await page.evaluate(n=>window.__lab.advance(n,{x:-.7,z:0}),n)
 if(!process.env.SKIP_CAPTURES)await page.screenshot({path:'captures/lab/pivot'+n+'.png'})
}
console.log('errors',errors)
const assert=(condition,msg)=>{if(!condition)throw Error(msg)}
for(const k of ['walk','jog','run','sprint']){
 const s=snapshots[k]
 assert(s.contacts.length>=6,k+' cadence')
 assert(s.contacts.filter(h=>h.side===-1).length>=.75*s.contacts.length,k+' preferred foot')
 assert(s.positionUpdates===1,k+' no positional resets during play')
 assert(s.contacts.every(h=>h.error<=.013&&h.alignment>.86),k+' verified contacts')
 assert(s.freeSteps>s.contacts.length*8,k+' free roll')
}
assert(snapshots.sprint.peakGap<1.15,'sprint gap')
assert(snapshots.walk.peakGap<snapshots.run.peakGap,'pace-dependent control')
assert(snapshots.turn.contacts.some(h=>h.surface==='inside'),'inside turn')
assert(snapshots.outside.contacts.some(h=>h.surface==='inside'),'lateral transfer')
assert(snapshots.stop.contacts.some(h=>h.surface==='sole'),'sole stop')
for(const [name,s] of Object.entries(snapshots))if(name.startsWith('pivot')){
 const pull=s.contacts.find(h=>h.pivot)
 // A solid foot can stop the ball at the last sampled frame. Still
 // require a real rearward exit after the pivot and a close playable ball.
 const exitsBackward=pull&&s.trace.some(p=>p.time>pull.time+.20&&p.bx<-.35)
 const endsUnderControl=s.ball.vx<-.01||(Math.abs(s.ball.vx)<.05&&s.gap<.37&&exitsBackward)
 assert(pull && pull.surface===(name.startsWith('pivot0.38')?'inside':'outside') && s.contacts.some(h=>h.time>pull.time+.25)&&endsUnderControl&&s.gap<.85&&s.peakGap<1,name)
}
assert(errors.length===0,'JS errors')
console.log('All contact assertions passed')
}finally{await browser.close();await server.close()}
