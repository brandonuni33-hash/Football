import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const issues=[]
const take=async (p,name)=>{if(process.env.STP_CAPTURE)await p.screenshot({path:process.env.STP_CAPTURE+'/'+name+'.png'})}
const mobile={...devices['iPhone 13 landscape'],deviceScaleFactor:1,viewport:{width:844,height:390}}
try{
 const p=await browser.newPage(mobile)
 p.on('pageerror',e=>issues.push(e.message))
 await p.goto(base+'studio/?canal=candidate&joueur=yanis-studio-05&pack=course-appuis')
 await p.waitForFunction(()=>document.querySelector('#play')?.disabled===false)
 await take(p,'studio')
 await p.locator('#play').click({timeout:20000})
 await p.waitForURL(/lab.html\?match=3v3/)
 const path=p.url()
 assert.match(path,/revisionPack=06.2/)
 await p.waitForSelector('#city-start')
 await take(p,'opening')
 await p.locator('#city-start').tap()
 await p.waitForFunction(()=>document.querySelector('time')?.textContent!=='03:00')
 await p.locator('#city-pause').tap()
 await p.waitForSelector('#city-overlay:not([hidden])')
 assert.equal(await p.locator('#city-start').innerText(),'Reprendre')
 console.log('studio -> city -> live clock -> pause',path)
 await p.close()
 const page=await browser.newPage(mobile)
 page.on('pageerror',e=>issues.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 const launch=async()=>{
  await page.goto(path+'&test')
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  await page.evaluate(()=>document.querySelector('#city-start').click())
  assert.equal(await page.locator('#lab-world').getAttribute('data-revision'),'06.2')
 }
 await launch()
 const button=async id=>page.locator('[data-act='+id+']').isVisible()
 const city=async()=>page.evaluate(()=>window.__lab.city())
 const advance=(args)=>page.evaluate(([n,input])=>window.__lab.series(n,input??{x:0,z:0}).at(-1),args)
 const view=async name=>{await page.evaluate(()=>window.__lab.view());await take(page,name)}
 const tap=async sel=>{
  const box=await page.locator(sel).boundingBox();assert(box,sel)
  await page.touchscreen.tap(box.x+box.width*.5,box.y+box.height*.5)
  return page.evaluate(()=>window.__lab.sample())
 }
 assert(await button('shoot')&&await button('pass')&&await button('cross')&&!(await button('tackle'))&&!(await button('sprint')))
 await advance([60,{x:.38,z:0,analogMovement:true}]);await view('attack')
 const pass=await tap('[data-act=pass]');assert(pass.pass)
 await advance([1,pass]);await advance([16]);await view('support')
 assert.equal((await city()).players[0].passes,1)
 assert(await button('pass')&&!await button('call')&&!await button('tackle'))
 // Wait for a Blue teammate to receive, then use the same slot labelled Appel.
 for(let i=0;i<120&&(await city()).owner<0;i++)await advance([1])
 const supporting=await city()
 assert(supporting.owner===1||supporting.owner===2,'Expected a teammate to receive the opening pass')
 assert(await button('call')&&!await button('pass'))
 const call=await tap('[data-act=call]');assert(call.call&&!call.pass)
 await advance([1,call]);assert.equal((await city()).calls,1)
 const live=await page.evaluate(()=>{
  const l=window.__lab,actions=[],perf=[],id={x:0,z:0}
  let was='ready',hold=0,maxHold=0,contacts=0,defense=false,attack=false
  for(let i=0;i<1300;i++){
   const now=performance.now()
   l.series(10,id)
   const ms=performance.now()-now
   const c=l.city()
   if(c.phase==='playing')perf.push(ms/10)
   if(c.contacts===contacts&&c.phase==='playing')hold+=10;else hold=0
   maxHold=Math.max(maxHold,hold);contacts=c.contacts
   const visible=Array.from(document.querySelectorAll('button[data-act]:not([hidden])')).map(x=>x.dataset.act)
   if(!c.attacking&&visible.includes('tackle')&&visible.includes('jockey')&&visible.includes('teamPress')&&!visible.includes('intercept'))defense=true
   if(c.attacking&&c.owner>0&&c.owner<3&&visible.includes('call')&&!visible.includes('pass')&&!visible.includes('tackle'))attack=true
   if(c.phase!==was){actions.push([c.phase,...c.score]);was=c.phase}
   if(c.phase==='end')break
  }
  l.view()
  perf.sort((a,b)=>a-b)
  return {state:l.city(),actions,attack,defense,maxHold:maxHold/60,p50:perf[Math.floor(perf.length*.50)],p95:perf[Math.floor(perf.length*.95)],graphics:l.graphics()}
 })
 console.log('full match',JSON.stringify(live))
 await take(page,'finish')
 assert.equal(live.state.phase,'end')
 assert(live.state.score.includes(3)||live.state.elapsed>=179.999)
 assert(live.attack&&live.defense)
 assert(live.maxHold<12,'Possession blocked during the unattended sequence')
 assert(live.state.players.length===6&&live.state.players.every(p=>p.distance>.5))
 assert(live.state.players.slice(1).some(p=>p.passes)&&live.state.players.slice(1).some(p=>p.shots))
 assert(live.state.error<=.013)
 await page.evaluate(()=>document.querySelector('#city-start').click())
 const fresh=await city()
 assert.equal(fresh.phase,'playing');assert.deepEqual(fresh.score,[0,0]);assert.equal(fresh.elapsed,0);assert.equal(fresh.owner,0)
 // Real match context, not a forced HUD mode: wait for a nearby Red carrier.
 const beforePress=await page.evaluate(()=>{
  const l=window.__lab,idle={x:0,z:0}
  for(let i=0;i<2400;i++){
   const c=l.city()
   if(c.phase==='playing'&&c.owner>=3){
    const o=c.players[c.owner],gaps=[1,2].map(n=>Math.hypot(c.players[n].x-o.x,c.players[n].z-o.z))
    if(Math.min(...gaps)<5.5)return {nearest:gaps[0]<gaps[1]?1:2}
   }
   l.series(1,idle)
  }
 })
 assert(beforePress,'Expected a Red carrier near a Blue teammate')
 const cdp=await page.context().newCDPSession(page)
 const pressing=page.locator('[data-act=teamPress]')
 const bounds=await pressing.boundingBox();assert(bounds)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:0}]})
 const pressed=await page.evaluate(()=>window.__lab.sample())
 assert(pressed.teamPress&&!pressed.jockey&&!pressed.tackle)
 await advance([1,pressed])
 assert.equal((await city()).pressing,beforePress.nearest)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await advance([1,await page.evaluate(()=>window.__lab.sample())])
 assert.equal((await city()).pressing,-1)
 console.log('real match: nearest teammate presses and release cancels')
 await launch()
 const restarts=await page.evaluate(()=>{
  const l=window.__lab,results=[]
  for(const [x,z,vx,vz] of [[5,8,0,8],[-15.94,4,-10,0],[-15.94,4,-10,0],[15.94,0,10,0],[-15.94,0,-10,0]]){
   const {p}=l.snapshot()
   l.ballProbe(x-p.x,z-p.z,vx,vz)
   l.series(5,{x:0,z:0})
   const a=l.city(),banner=document.querySelector('#city-event').textContent
   for(let i=0;i<110&&l.city().phase==='break';i++)l.series(1,{x:0,z:0})
   const b=l.city()
   results.push([banner,a.phase,a.score,b.phase,b.owner])
  }
  return results
 })
 console.log('boundary probes',restarts)
 assert.deepEqual(restarts.map(t=>t[0].split(' · ')[0]),['Touche','Sortie de but','Corner','BUT','BUT'])
 assert(restarts.every(t=>t[1]==='break'&&t[3]==='playing'))
 assert.deepEqual(restarts.at(-1)[2],[1,1])
 for(const side of [-1,1]){
  await launch()
  const a=await page.evaluate(side=>{
   const l=window.__lab
   const rows=l.feintAudit(side,38,{x:.18,z:0,analogMovement:true})
   return [rows.at(-1).bodyFeints,Math.max(...rows.map(r=>r.footLayer)),Math.max(...rows.slice(1,11).map(r=>r.lean*-side)),Math.max(...rows.slice(9,24).map(r=>r.lean*side))]
  },side)
  assert(a[0]===1&&a[1]>.8&&a[2]>.35&&a[3]>.3)
  console.log('match feint',side,a)
 }
 await launch()
 const fine=await page.evaluate(()=>{
  const l=window.__lab,seq=[]
  for(let i=0;i<80;i++){
   l.series(1,{x:.18,z:0,fineTap:i===0,fine:i===0,analogMovement:true})
   const n=l.snapshot().fineRemaining
   if(seq.at(-1)!==n)seq.push(n)
  }
  return seq
 })
 assert.deepEqual(fine,[4,3,2,1,0])
 console.log('match fine',fine)
 for(const action of ['shoot','cross']){
  await launch()
  const a=await tap('[data-act='+action+']')
  await advance([1,a]);await advance([23])
  const s=await page.evaluate(()=>window.__lab.snapshot())
  console.log('match action',action,s.labAction)
  assert.equal(s.labAction?.kind,action==='shoot'?'laces':'cross')
 }
 // Clock fixture only. Keep the ball in play away from goal to
 // exercise a 0-0 finish without patching the timer or the score.
 await launch()
 const timeout=await page.evaluate(()=>{
  const l=window.__lab,idle={x:0,z:0}
  for(let i=0;i<180;i++){
   const h=l.snapshot().p
   l.ballProbe(-h.x,(i%2?5:-5)-h.z,0,0)
   l.series(60,idle)
  }
  return l.city()
 })
 assert.equal(timeout.phase,'end')
 assert(Math.abs(timeout.elapsed-180)<.001)
 assert.deepEqual(timeout.score,[0,0])
 console.log('clock fixture',timeout.elapsed,timeout.score)
 assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
