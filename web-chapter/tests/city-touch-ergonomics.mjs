import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]+'lab.html?match=3v3&test'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const issues=[]
try{
 for(const [w,h,largest] of [[568,320,false],[667,375,true],[844,390,false],[932,430,false],[390,844,false]]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,viewport:{width:w,height:h}})
  page.on('pageerror',e=>issues.push(e.message))
  await page.addInitScript(max=>{
   window.requestAnimationFrame=()=>1
   if(max)localStorage.setItem('stp:dual-controls:v1',JSON.stringify({rightSize:115,rightX:24,rightY:26,actionsSize:112}))
  },largest)
  await page.goto(base);await page.waitForFunction(()=>window.__lab,null,{polling:100})
  await page.locator('#city-start').tap()
  const ctx=phase=>page.evaluate(attack=>window.__lab.controlPhase(attack),phase)
  const visible=()=>page.locator('#lab-pad [data-act]:visible').allTextContents()
  const boxes=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#lab-pad button[data-act]:not([hidden]), #lab-pad .stp-technical')).filter(e=>e.getClientRects().length).map(e=>{
   const r=e.getBoundingClientRect()
   return {id:e.dataset.act??'stick',x:r.x+r.width/2,y:r.y+r.height/2,size:r.width,w:innerWidth,h:innerHeight,
    hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-act],.stp-technical')===e}
  }))
  const checkBoxes=async()=>{
   const all=await boxes()
   for(const a of all){
    assert(a.hit&&a.size>=43.9&&a.x>=a.size/2&&a.y>=a.size/2&&a.x+a.size/2<=a.w&&a.y+a.size/2<=a.h,JSON.stringify(a))
    for(const b of all)if(a!==b)assert(Math.hypot(a.x-b.x,a.y-b.y)>=(a.size+b.size)/2+1.5,JSON.stringify([a,b]))
   }
   return all
  }
  assert.deepEqual(await visible(),['Centre','Passe','Tir'])
  await page.evaluate(()=>window.__lab.controlOwner(false))
  assert.deepEqual(await visible(),['Centre','Passe','Tir'])
  const attack=await checkBoxes()
  const cdp=await page.context().newCDPSession(page)
  const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const point=async(selector,id)=>{
   const b=await page.locator(selector).boundingBox();assert(b,selector)
   return {x:b.x+b.width/2,y:b.y+b.height/2,id}
  }
  const sample=()=>page.evaluate(()=>window.__lab.sample())
  const move=await point('#lab-pad .stp-stick-target',1)
  const shot=await point('[data-act=shoot]',2)
  await send('touchStart',[move])
  move.x+=20;await send('touchMove',[move])
  await send('touchStart',[move,shot])
  await ctx(false)
  assert.deepEqual(await visible(),['Pressing','Frein','Tacle'])
  const defense=await checkBoxes()
  assert(!defense.some(a=>a.id==='stick'))
  const bail=await sample()
  assert(Math.hypot(bail.x,bail.z)>.1,'Turnover released movement stick')
  await send('touchEnd',[move])
  const safe=await sample()
  assert(!safe.shoot&&!safe.tackle&&!safe.slide,'Turnover converted the held shot')
  await send('touchEnd')
  const brake=await point('[data-act=jockey]',3)
  await send('touchStart',[brake]);assert((await sample()).jockey)
  await send('touchEnd');assert(!(await sample()).jockey)
  const press=await point('[data-act=teamPress]',6)
  await send('touchStart',[press]);assert((await sample()).teamPress)
  await send('touchEnd');assert(!(await sample()).teamPress)
  const tackle=await point('[data-act=tackle]',4)
  await send('touchStart',[tackle]);await send('touchEnd');assert((await sample()).tackle)
  // The actual finger event timestamps can vary during software rendering;
  // the exact double-tap threshold is asserted separately in dual-analog.ts.
  await page.keyboard.press('KeyB');assert(!(await sample()).intercept)
  await ctx(true);assert.deepEqual(await visible(),['Centre','Passe','Tir'])
  if(process.env.STP_CAPTURE&&w===844){
   await page.evaluate(()=>window.__lab.view());await page.screenshot({path:process.env.STP_CAPTURE+'/attaque.png'})
   await ctx(false);await page.screenshot({path:process.env.STP_CAPTURE+'/defense.png'})
  }
  assert.equal(attack.find(x=>x.id==='shoot').x,defense.find(x=>x.id==='tackle').x)
  assert.equal(attack.find(x=>x.id==='pass').y,defense.find(x=>x.id==='jockey').y)
  console.log(w,h,largest?'réglages max':'réglages standard','attaque/défense, zones, multitouch et bascule : OK')
  await page.close()
 }
 assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
