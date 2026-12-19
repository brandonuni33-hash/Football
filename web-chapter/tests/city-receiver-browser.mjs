import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const remote=process.env.STP_VERIFY_URL
const server=remote?null:await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=new URL(remote??'lab.html?match=3v3',server?.resolvedUrls.local[0]);base.searchParams.set('test','1')
const browser=await chromium.launch({executablePath:await binary.executablePath(),...(remote&&process.env.HTTPS_PROXY&&{proxy:{server:process.env.HTTPS_PROXY}}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const issues=[]
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,ignoreHTTPSErrors:true,viewport:{width:844,height:390}})
 page.on('pageerror',e=>issues.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 assert.equal((await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:45000})).status(),200)
 await page.waitForFunction(()=>window.__lab,null,{polling:100,timeout:30000})
 await page.locator('#city-start').tap()
 const cdp=await page.context().newCDPSession(page)
 const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const point=async selector=>{
  const b=await page.locator(selector).boundingBox();assert(b)
  return {x:b.x+b.width/2,y:b.y+b.height/2,id:1}
 }
 for(const sign of [-1,1]){
  await page.evaluate(()=>window.__lab.reset())
  const pass=await point('[data-act=pass]')
  await send('touchStart',[pass])
  await send('touchMove',[{...pass,x:pass.x+17,y:pass.y+sign*25}])
  await send('touchEnd')
  const result=await page.evaluate(()=>{
   const a=window.__lab, cmd=a.sample()
   const before=a.city()
   a.series(1,cmd);const s=a.advance(18,{x:0,z:0}),k=a.city()
   a.view()
   const label=document.querySelector('#city-phase').textContent
   let firstTouch=-1
   for(let i=0;i<115;i++){
    a.series(1,{x:0,z:0})
    const t=a.city()
    if(t.owner>=0){firstTouch=t.owner;break}
   }
   return {cmd,s:s.labAction,k,before,label,firstTouch}
  })
  console.log('passe',sign,result.cmd.aimZ,result.k.receiver,result.label,result.firstTouch,result.s)
  if(!process.env.STP_BASELINE){
   assert(result.cmd.pass&&Math.sign(result.cmd.aimZ)===sign)
   assert(result.s?.kind==='pass'&&Math.sign(result.s.vz)===sign)
   assert(result.k.receiver===1||result.k.receiver===2)
   assert.equal(result.firstTouch,result.k.receiver)
   assert(result.label===`Passe → ${result.k.players[result.k.receiver].name}`)
   const aimed=result.k.players[result.k.receiver]
   assert.equal(Math.sign(aimed.z-result.before.players[0].z),sign)
  }
 }
 for(const owned of [false,true])for(const reversal of [false,true]){
  await page.evaluate(owned=>{window.__lab.reset();if(!owned)window.__lab.ballProbe(14,6,0,0)},owned)
  const stick=await point('#lab-pad .stp-stick-target')
  await send('touchStart',[stick])
  await send('touchMove',[{...stick,x:stick.x+28}])
  const ticks=()=>page.evaluate(()=>{
   const a=window.__lab, samples=[]
   for(let i=0;i<26;i++){
    a.series(1,a.sample());samples.push(a.pose())
   }
   return samples
  })
  const first=(await ticks()).at(-1)
  await send('touchMove',[{...stick,x:stick.x-(reversal?28:0),y:stick.y-(reversal?0:28)}])
  const samples=await ticks()
  await send('touchEnd')
  const last=samples.at(-1), delay=samples.findIndex(q=>(reversal?-q.vx:-q.vz)>.4&&Math.abs(reversal?q.vz:q.vx)<(reversal?-q.vx:-q.vz))
  const opposite=samples.filter(q=>(reversal?q.vx:q.vz)>.12).length
  console.log('virage',owned,reversal?180:90,'alignement (ticks)',delay,'mauvais sens (ticks)',opposite,'vitesse finale',[last.vx,last.vz].map(x=>+x.toFixed(2)),'déplacement',last.root.map((x,i)=>+(x-first.root[i]).toFixed(2)))
  if(!process.env.STP_BASELINE){
   assert(delay>=0&&delay<22)
   assert((reversal?-last.vx:-last.vz)>.55)
  }
 }
 // Sample the original hand-off from the real touch surface, not by
 // calling the pace function. In free space, measure the velocity it produces.
 const stick=await point('#lab-pad .stp-stick-target')
 const march=[]
 for(const px of [4,6,8,10,12,14,16,18,20,22,25,30,36,43,52,61]){
  await page.evaluate(()=>{window.__lab.reset();window.__lab.ballProbe(14,6,0,0)})
  await send('touchStart',[stick])
  await send('touchMove',[{...stick,x:stick.x+px}])
  march.push(await page.evaluate(()=>{
   const a=window.__lab,i=a.sample(),s=a.series(15,i).at(-1)
   return {tilt:Math.hypot(i.x,i.z),request:i.movePace,pace:s.pace}
  }))
  await send('touchEnd')
 }
 console.log('inclinaison / vitesse',JSON.stringify(march))
 if(!process.env.STP_BASELINE){
  assert(march.some(m=>m.tilt>.029&&m.tilt<.10&&m.pace>0))
  assert(march.every((m,i)=>!i||m.pace>=march[i-1].pace-.015))
 }
 assert.deepEqual(issues,[])
}finally{await browser.close();await server?.close()}
