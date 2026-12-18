import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const stats=[]
 for(const mode of ['avant','pied-fort']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(base+'lab.html?test&pied-fort='+mode)
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  const scenarios=await page.evaluate(()=>{
   const lab=window.__lab; const cases=[]
   for(const preferred of [-1,1]){
    if(preferred===1)document.getElementById('foot').click()
    for(const m of [.08,.12,.19,.23])for(const direction of [-1,0,1]){
     lab.reset()
     const inputs=Array.from({length:160},(_,i)=>{
      const yaw=direction*Math.max(0,i-24)*.082
      return {x:m*Math.cos(yaw),z:m*Math.sin(yaw),analogMovement:true}
     })
     const a=lab.collisionAudit(inputs)
     cases.push({preferred,m,direction,dominant:a.contacts.filter(c=>c.side===preferred).length,total:a.contacts.length,
      inside:a.contacts.filter(c=>c.surface==='inside').length,outside:a.contacts.filter(c=>c.surface==='outside').length,depth:Math.max(...a.out.map(x=>x.depth)),gap:Math.max(...a.out.map(x=>x.gap)),
      lost:a.out.filter(x=>x.carrier!=='player').length,
      wrong:a.contacts.filter(c=>Math.abs(c.bodyLateral)>.42&&['inside','outside'].includes(c.surface)&&c.surface!==(c.side*c.bodyLateral>0?'outside':'inside')).length})
    }
   }
   return cases
  })
  const summary=[-1,1].map(side=>{
   const a=scenarios.filter(x=>x.preferred===side)
   const sum=k=>a.reduce((n,x)=>n+x[k],0)
   return {side,dominant:sum('dominant'),total:sum('total'),inside:sum('inside'),outside:sum('outside'),wrong:sum('wrong'),lost:sum('lost'),depth:Math.max(...a.map(x=>x.depth)),gap:Math.max(...a.map(x=>x.gap))}
  })
  stats.push(summary);console.log(mode,summary)
  if(process.env.STP_DETAIL)console.log(scenarios)
  await page.close()
 }
 if(!process.env.STP_COMPARE_ONLY)for(const [i,s] of stats[1].entries()){
  const b=stats[0][i]
  assert(s.dominant/s.total>=.85&&s.dominant/s.total>=b.dominant/b.total)
  assert(s.total>b.total*.85&&s.depth<.008&&s.lost<=b.lost)
  assert(s.wrong<=b.wrong&&s.inside>0&&s.outside>0)
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
