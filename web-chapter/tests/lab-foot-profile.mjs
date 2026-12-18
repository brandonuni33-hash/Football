import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'}),base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const stats=[]
 for(const mode of ['avant','actuel']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await page.goto(base+'lab.html?test&profil-pied='+mode)
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  const scenarios=await page.evaluate(()=>{
   const lab=window.__lab, cases=[]
   for(const preferred of [-1,1]){
    if(preferred===1)document.getElementById('foot').click()
    for(const m of [.08,.17,.23,.30,.39,.49])for(const direction of [-1,0,1]){
     lab.reset()
     const inputs=Array.from({length:155},(_,i)=>{
      const yaw=direction*Math.max(0,i-26)*.045
      return {x:m*Math.cos(yaw),z:m*Math.sin(yaw),analogMovement:true}
     })
     const a=lab.collisionAudit(inputs)
     cases.push({preferred,m,direction,dominant:a.contacts.filter(c=>c.side===preferred).length,total:a.contacts.length,
      depth:Math.max(...a.out.map(x=>x.depth)),gap:Math.max(...a.out.map(x=>x.gap)),
      lost:a.out.filter(x=>x.carrier!=='player').length,
      wrong:a.contacts.filter(c=>Math.abs(c.bodyLateral)>.42&&['inside','outside'].includes(c.surface)&&c.surface!==(c.side*c.bodyLateral>0?'outside':'inside')).length})
    }
   }
   return cases
  })
  if(mode==='actuel')for(const c of scenarios.filter(c=>c.direction===0&&c.m<=.39)){
   assert.equal(c.dominant,c.total,JSON.stringify(c))
   assert(c.total>2)
  }
  const summary=[false,true].map(inner=>[-1,1].map(side=>{
   const a=scenarios.filter(x=>x.preferred===side&&(x.m<=.23)===inner)
   const sum=k=>a.reduce((n,x)=>n+x[k],0)
   return {side,inner,dominant:sum('dominant'),total:sum('total'),wrong:sum('wrong'),lost:sum('lost'),depth:Math.max(...a.map(x=>x.depth)),gap:Math.max(...a.map(x=>x.gap))}
  })).flat()
  stats.push(summary);console.log(mode,summary)
  if(process.env.STP_DETAIL)console.log(scenarios)
  if(mode==='actuel'){
   await page.locator('#dribble-tune').click()
   await page.locator('#tune-weakfoot').fill('32')
   await page.locator('#tune-weakfoot').dispatchEvent('change')
   assert.equal(await page.locator('output[for=tune-weakfoot]').textContent(),'32/99')
   await page.reload()
   await page.waitForFunction(()=>window.__lab,null,{polling:100})
   assert.match(await page.locator('#foot').textContent(),/gauche/)
   const retained=await page.evaluate(()=>window.__lab.advance(0,{x:0,z:0}).footProfile)
   assert.deepEqual(retained,{dominantFoot:1,weakFootRating:32})
  }
  await page.close()
 }
 if(!process.env.STP_COMPARE_ONLY)for(const [i,s] of stats[1].entries()){
  const b=stats[0][i]
  assert(s.dominant/s.total>=b.dominant/b.total-.01)
  assert(s.total>b.total*.85&&s.depth<.008&&s.lost<=b.lost)
  if(s.inner)assert(s.dominant/s.total>=.80&&s.dominant>b.dominant)
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
