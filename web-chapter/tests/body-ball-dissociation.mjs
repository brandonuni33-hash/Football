import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const url=server.resolvedUrls.local[0]+'lab.html?test&micro=v1.2'
 const all={}
 for(const query of ['&body=v1.1','']){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[query?'v11':'v12']=await page.evaluate(()=>{
   const l=window.__lab
   const take=(x,z,fine,frames,sprint=false)=>{
    const a=l.snapshot(), trace=[]
    for(let i=0;i<frames;i++){l.series(1,{x,z,fine,sprint});const p=l.pose();const s=l.snapshot();trace.push([p.bodyLoad,p.bodyShoulders,p.beats,s.ball.x,s.ball.z,p.feet[0][1],p.feet[1][1],s.p.vx,s.p.vz,s.bodyFree])}
    const s=l.snapshot(),a0=l.pose()
    return {hits:s.contacts.slice(a.contacts.length),p:s.p,travel:Math.hypot(s.p.x-a.p.x,s.p.z-a.p.z),
      gap:s.gap,ball:{...s.ball},free:s.bodyFree,beats:a0.beats,positions:s.positionUpdates,
      load:[Math.min(...trace.map(x=>x[0])) ,Math.max(...trace.map(x=>x[0]))],
      shoulders:[Math.min(...trace.map(x=>x[1])),Math.max(...trace.map(x=>x[1]))],
      first:s.contacts.slice(a.contacts.length).at(0)?.time-a.time,trace}
   }
   const normal=()=>{l.reset();return take(.52,0,false,32)}
   const carry=normal()
   const micro=take(.44,0,true,12)
   const cut=take(.23,.36,true,12)
   const release=take(.66,.09,false,24)
   const accelerate=take(1,0,false,50,true)
   const lineA={carry,micro,cut,release,accelerate}

   l.reset()
   const run=take(.86,0,false,36)
   const feint=take(.56,.50,true,18)
   const change=take(.44,-.56,true,29)
   const brake=take(0,0,false,17)
   const lineB={run,feint,change,brake}

   l.reset()
   const wait=take(0,0,true,38)
   const fakeR=take(.17,.30,true,8)
   const fakeL=take(.16,-.29,true,8)
   const out=take(.31,.44,false,30)
   const lineC={wait,fakeR,fakeL,out}

   l.reset()
   const dribble=take(.25,0,false,44)
   const shift=take(.16,-.25,true,10)
   const exit=take(.82,0,false,18)
   const go=take(1,0,false,49,true)
   const lineD={dribble,shift,exit,go}
   const bothButtons=take(1,0,true,12,true)

   l.reset()
   const rapid=[]
   for(let i=0;i<8;i++){
    rapid.push(take(.42,i%2?.13:-.13,true,5))
    rapid.push(take(.42,i%2?.13:-.13,false,5))
   }

   const rootTrust=[]
   for(const z of [-2,2]){
    l.reset();l.ballProbe(.47,z,0,0)
    rootTrust.push(take(.58,.42,true,36).p)
   }
   // An identical ball shot away from the character coasts equally with F1
   // held/released. No hidden control force or brake in the held state.
   const coast=[]
   for(const fine of [false,true]){
    l.reset();l.ballProbe(.42,1.58,2.4,.13)
    coast.push(take(0,0,fine,34).trace.map(t=>[t[3],t[4]]))
   }
   return {lineA,lineB,lineC,lineD,bothButtons,rapid,rootTrust,coast,hero:document.querySelector('#lab-world').dataset.actor}
  })
 }
 const p=await page.evaluate(()=>{
  const l=window.__lab,slow=document.querySelector('#slow')
  slow.click();const a=slow.textContent, one=l.snapshot().slow
  slow.click();const b=slow.textContent, two=l.snapshot().slow
  slow.click();const c=slow.textContent, three=l.snapshot().slow
  document.querySelector('#dribble-tune').click()
  const t=document.querySelector('#tune-bodySway');t.value='1.25';t.dispatchEvent(new Event('input',{bubbles:true}))
  const changed=l.tuning.bodySway
  document.querySelector('#dribble-config [data-close]').click()
  l.reset()
  return {a,one,b,two,c,three,changed}
 })
 const cdp=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const coord=async sel=>{let b=await page.locator(sel).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width}}
 const fine=await coord('[data-act=fine]'), stick=await coord('#move-joystick')
 const s1={id:1,x:stick.x+stick.w*.18,y:stick.y}
 const s2={id:2,x:fine.x,y:fine.y}
 await send('touchStart',[s1]);await send('touchStart',[s1,s2])
 await page.waitForFunction(()=>window.__lab.sample().fine)
 const held=await page.evaluate(()=>{const l=window.__lab,x=l.sample();l.series(12,x);return {x,free:l.snapshot().bodyFree,touches:l.snapshot().contacts.length}})
 await send('touchCancel',[])
 await page.waitForFunction(()=>!window.__lab.sample().fine)
 const view=await page.evaluate(()=>{
  const l=window.__lab;l.reset();l.advance(35,{x:.43,z:0});l.advance(17,{x:.22,z:.42,fine:true});return l.graphics()
 })
 mkdirSync('captures/lab',{recursive:true})
 await page.screenshot({path:'captures/lab/body-ball-v12.png'})
 const compact=Object.fromEntries(Object.entries(all).map(([m,d])=>[m,Object.fromEntries(['lineA','lineB','lineC','lineD'].map(k=>[k,Object.fromEntries(Object.entries(d[k]).map(([name,s])=>[name,{hits:s.hits.map(h=>h.surface),travel:+s.travel.toFixed(3),x:s.p.vx,z:s.p.vz,gap:+s.gap.toFixed(3),free:s.free,beats:s.beats,first:s.first,load:s.load,shoulders:s.shoulders}]))]))]))
 writeFileSync('captures/lab/body-ball-results.json',JSON.stringify({all,compact,held,p,view,err}))
 console.log(JSON.stringify({compact,rapid:all.v12.rapid.map(x=>[x.free,x.hits.length]),held,p,view,err},null,1))
 if(process.env.TUNE!=='1'){
  const a=all.v12
  const {lineA,lineB,lineC,lineD}=a
  const holding=[a.bothButtons,lineA.micro,lineA.cut,lineB.feint,lineB.change,lineC.wait,lineC.fakeR,lineC.fakeL,lineD.shift,...a.rapid.filter((_,i)=>!(i%2))]
  assert.equal(a.hero,'astra')
  assert(holding.every(s=>s.free&&s.hits.length===0&&s.positions===1))
  assert(lineA.micro.travel>.12&&lineA.cut.travel>.11)
  assert(lineA.release.hits.length&&lineA.release.first<.29&&lineA.accelerate.p.vx>4.65)
  assert(lineB.feint.p.vz>.65&&lineB.change.p.vz<-.65&&lineB.feint.beats===0&&lineB.change.beats===0)
  assert(lineB.feint.load[0]<-.11&&lineB.change.load[1]>.11)
  assert(lineB.feint.shoulders[1]>.05&&lineB.change.shoulders[0]<-.05)
  assert(lineC.wait.beats>0&&lineC.out.hits.some(h=>h.surface==='outside'))
  assert(lineD.go.p.vx>4.65&&lineD.exit.hits.length+lineD.go.hits.length>0)
  const afterRelease=[lineA.release,lineC.out,lineD.exit,...a.rapid.filter((_,i)=>i%2)].flatMap(s=>s.hits)
  assert(afterRelease.length>=4&&afterRelease.every(h=>h.error<=.013&&h.alignment>.86&&h.surface!=='sole'))
  assert.deepEqual(a.rootTrust[0],a.rootTrust[1],'stick, not ball position, owns player trajectory')
  assert.deepEqual(a.coast[0],a.coast[1],'an untouched ball coasts identically')
  assert(held.free&&held.touches===0)
  assert(p.one===.5&&p.two===.25&&p.three===1&&p.changed===1.25)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
