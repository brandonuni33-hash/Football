import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const recorded=[]
 for(const mode of ['avant','corrigé']){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test&collisions='+encodeURIComponent(mode)+'&surfaces='+encodeURIComponent(mode)+(process.env.STP_STRIDE==='1'?'&canal=candidate&pack=course-appuis':''))
  await p.waitForFunction(()=>window.__lab,null,{polling:100})
  if(mode==='corrigé'){
   const motion=await p.evaluate(()=>[{x:.47,z:0},{x:.94,z:0,sprint:true},{x:.39,z:.20}].flatMap(move=>[-1,1].map(side=>{
    const a=window.__lab;a.reset();return {move,side,trace:a.feintAudit(side,25,{...move,analogMovement:true},3)}
   })))
   for(const {move,side,trace} of motion){
    const active=trace.filter(x=>x.clip?.key==='feint')
    assert(active.length>=13,JSON.stringify({move,side,active:active.length}))
    assert.equal(trace.at(-1).bodyFeints,1)
    assert(active.some(x=>x.footLayer>.75&&x.feet.some(f=>f[1]>.124)),JSON.stringify({move,side,feet:active.map(x=>x.feet)}))
    assert(active.some(x=>x.feet[0][1]>.105)&&active.some(x=>x.feet[1][1]>.105),'les deux jambes participent')
    assert(Math.hypot(trace.at(-1).body[0]-trace[0].body[0],trace.at(-1).body[1]-trace[0].body[1])>.10)
   }
   console.log('Six feintes complètes en déplacement, dont arrivée en sprint : deux appuis + clip Astra.')
  }
  const tests=await p.evaluate(()=>{
   const a=window.__lab; const cases=[]
   for(const m of [.08,.12,.19,.23,.47])for(const direction of [-1,1]){
    a.reset()
    const inputs=Array.from({length:160},(_,i)=>{
     const yaw=direction*Math.max(0,i-24)*.082
     return {x:m*Math.cos(yaw),z:m*Math.sin(yaw),analogMovement:true}
    })
    cases.push(a.collisionAudit(inputs))
   }
   return cases
  })
  const pairs=tests.flatMap(t=>t.out.flatMap(r=>r.pair))
  const contacts=tests.flatMap(t=>t.contacts).filter(c=>Math.abs(c.bodyLateral)>.42&&['inside','outside'].includes(c.surface))
  const positions=tests.flatMap(t=>t.out.map(r=>r.depth))
  const built={max:Math.max(...positions),deep:positions.filter(d=>d>.008).length,solverMax:Math.max(0,...pairs.map(p=>p.depth)),
   guards:tests.reduce((n,t)=>n+t.out.at(-1).guards,0),contactN:contacts.length,wrong:contacts.filter(c=>c.surface!==(c.side*c.bodyLateral>0?'outside':'inside')).length,
   total:tests.reduce((n,t)=>n+t.contacts.length,0)}
  if(process.env.STP_PENETRATION_DETAIL)console.log(mode,JSON.stringify(tests.flatMap((t,caseId)=>t.out.flatMap(r=>r.pair.some(q=>q.depth>.008)?[{caseId,...r}]:[])).sort((a,b)=>Math.max(...b.pair.map(x=>x.depth))-Math.max(...a.pair.map(x=>x.depth))).slice(0,6)));
  recorded.push(built);await p.close()
 }
 console.log(JSON.stringify({before:recorded[0],after:recorded[1]},null,2))
 if(process.env.STP_COMPARE_ONLY!=='1'){
  assert(recorded[1].guards>0)
  assert(recorded[1].deep<recorded[0].deep)
  assert(recorded[1].max<recorded[0].max)
  assert(recorded[1].contactN>20&&recorded[1].wrong<=recorded[0].wrong*.25)
  assert(recorded[1].total>recorded[0].total*.65)
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
