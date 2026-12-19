import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]+'lab.html?test&canal=candidate&pack=course-appuis'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
async function open(query=''){
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await page.goto(base+query)
 await page.waitForFunction(()=>window.__lab,null,{polling:100})
 assert.equal(await page.locator('#lab-world').getAttribute('data-revision'),'06.2')
 return page
}
try{
 const page=await open()
 const a=await page.evaluate(()=>{
  const l=window.__lab, still={x:0,z:0}, step=(n,cmd={})=>l.series(n,{...still,...cmd})
  const result={bank:l.astraBank().clips,pace:[],feints:[],actions:[],turns:[],impacts:[]}
  for(const x of [.33,.57,.84,1]){
   l.reset();l.ballProbe(0,7,0,0)
   const poses=l.turnAudit(Array.from({length:145},()=>({x,z:0,analogMovement:true,sprint:x===1})))
   const stays=[]
   for(let i=40;i<poses.length;i++){
    const a=poses[i-1],b=poses[i]
    if(a.loadedSide!==b.loadedSide||!b.loadedSide)continue
    const j=b.loadedSide===1?0:1
    stays.push(Math.hypot(a.feet[j][0]-b.feet[j][0],a.feet[j][2]-b.feet[j][2]))
   }
   result.pace.push([x,poses.at(-1).pace,stays.length,Math.max(...stays)])
  }
  for(const side of [-1,1])for(const x of [0,.18,.45]){
   l.reset();const move={x,z:0,analogMovement:true}
   step(38,move)
   const rows=l.feintAudit(side,38,move)
   result.feints.push({x,side,beats:rows.at(-1).bodyFeints,load:Math.max(...rows.map(r=>r.footLayer)),first:Math.max(...rows.slice(1,11).map(r=>r.lean*-side)),exit:Math.max(...rows.slice(9,24).map(r=>r.lean*side)),count:rows.filter(r=>r.clip?.key==='feint').length})
  }
  for(const move of ['pass','shoot','cross','stand','slide','intercept','shield']){
   const defend=['stand','slide','intercept'].includes(move)
   l.setWorkshop(defend?'lab-defense':move==='shield'?'adaptive':'finish');l.reset()
   if(move==='intercept'){l.serveNew('defense');step(7,{jockey:true})}
   step(move==='shield'?20:1,{[move==='stand'?'tackle':move]:true})
   const guard=l.snapshot().shielding
   step(46,{jockey:move==='intercept'})
   const s=l.snapshot()
   result.actions.push([move,s.labAction?.kind,guard,s.failed])
  }
  l.setWorkshop('adaptive')
  for(const [m,sign] of [[.11,1],[.15,-1],[.19,1],[.23,-1]]){
   l.reset()
   const poses=l.turnAudit(Array.from({length:180},(_,i)=>{
    const a=i<22?0:sign*(i-22)*(i<97?.079:.112)
    return {x:m*Math.cos(a),z:m*Math.sin(a),analogMovement:true}
   }))
   result.turns.push([m,Math.max(...poses.map(x=>x.gap)),poses.filter(x=>x.carrier!=='player').length,
    Math.min(...poses.map(x=>(x.feet[0][0]-x.feet[1][0])*Math.cos(x.yaw)-(x.feet[0][2]-x.feet[1][2])*Math.sin(x.yaw))),poses.at(-1).contact])
  }
  for(const [x,z] of [[.22,.05],[.49,0],[0,.5],[0,-.5],[-.39,.32]]){
   l.reset();const rows=l.impactAudit(145,{x,z,analogMovement:true})
   result.impacts.push([x,z,rows.length,Math.max(0,...rows.map(r=>Math.abs(r.visible)))])
  }
  return result
 })
 console.log(JSON.stringify(a))
 await page.close()
 const rec=await open('&reception')
 const received=await rec.evaluate(()=>[0,.62,-.62].map(z=>{
  const l=window.__lab;l.reset()
  document.querySelector('#feed-side').value='front'
  document.querySelector('#feed').click()
  for(let i=0;i<95&&l.snapshot().receive.active;i++)l.series(1,{x:0,z})
  return [z,l.snapshot().receive.report?.gesture]
 }))
 console.log('receptions',received)
 await rec.close()
 const studio=await open('&maitrise=reference&replay=course&vue=side')
 const compare=await studio.evaluate(()=>{
  const l=window.__lab,run=()=>{
   const out=[]
   for(let i=0;i<156;i++){document.getElementById('validation-frame').click();out.push(l.continuityPose().root)}
   return out
  }
  const a=run()
  document.getElementById('mastery-noball').click()
  const b=run()
  return {off:l.masteryRead().withoutBall,maxDelta:Math.max(...a.map(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])))}
 })
 console.log('matched',compare)
 await studio.close()
 assert.equal(a.bank.length,9)
 assert(a.pace.every((r,i)=>r[2]>10&&r[3]<.02&&(!i||r[1]>a.pace[i-1][1])))
 assert(a.feints.every(r=>r.beats===1&&r.load>.8&&r.first>.35&&r.exit>.30&&r.count>10))
 assert(a.actions.every(([name,kind,guard])=>name==='shield'?guard:name==='shoot'?!!kind:kind===name))
 assert(a.turns.every(([,gap,lost,min,n])=>gap<.68&&!lost&&min>.035&&n>=7))
 assert(a.impacts.every(([,,n,gap])=>n&&gap<.025))
 assert(received.every(([,action])=>action))
 assert(compare.off&&compare.maxDelta<.0001)
 assert.deepEqual(errors,[])
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
