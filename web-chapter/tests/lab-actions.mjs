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
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test&conduite=avant')
 await page.waitForFunction(()=>window.__lab)
 const r=await page.evaluate(()=>{
  const l=window.__lab,z={x:0,z:0}, results={ground:{},aerial:{},defense:{}}
  const seg=(n,i)=>l.advance(n,{...z,...i})
  const move=(stick,fine=false)=>{
   l.reset()
   const p=[]
   for(let i=0;i<94;i++){
    l.series(1,{x:stick,z:0,fine})
    const s=l.snapshot();p.push({gain:s.gripNow,gap:s.gap,side:(s.ball.z-s.p.z)*1,x:s.ball.x,y:s.ball.y})
   }
   const f=l.snapshot()
   return {strength:Math.max(...p.map(a=>a.gain)),gap:f.gap,offset:f.ball.z-f.p.z,roll:f.ball.x,teleports:f.positionUpdates,tail:p.slice(-45),touches:f.contacts.length}
  }
  results.grip={light:move(.18),moderate:move(.35),deep:move(.73),feint:move(.18,true)}
  document.querySelector('#foot').click()
  results.grip.left=move(.18)
  document.querySelector('#foot').click()
  for(const style of ['laces','ground','curl','curl-ground','outside','outside-ground','pass','pass-outside']){
   l.setWorkshop('finish')
   const pass=style.startsWith('pass')
   document.querySelector(pass?'#pass-style':'#shot-style').value=style
   seg(1,pass?{pass:true}:{shoot:true})
   const setup=[]
   for(let i=0;i<53;i++){l.series(1,z);const f=l.snapshot();setup.push({y:f.ball.y,z:f.ball.z,x:f.ball.x,action:f.labAction,rollSpin:f.rollSpin,plan:f.plan,speed:Math.hypot(f.ball.vx,f.ball.vz)})}
   const action=l.snapshot().labAction
   results.ground[style]={action,air:Math.max(...setup.map(x=>x.y)),z:setup[28].z,roll:setup[28].x,failed:l.snapshot().failed,trace:setup.map(x=>x.plan?.surface??null)}
  }
  for(const kind of ['header','chest','knee','head']){
   l.setWorkshop('aerial')
   document.querySelector('#cushion-style').value=kind
   l.serveNew(kind)
   seg(10,z)
   seg(1,kind==='header'?{header:true}:{cushion:true})
   const af=[]
   for(let i=0;i<36;i++){l.series(1,z);const f=l.snapshot();af.push({y:f.ball.y,vx:f.ball.vx,vy:f.ball.vy,x:f.ball.x})}
   results.aerial[kind]={action:l.snapshot().labAction,trace:af}
  }
  for(const [kind,input,serve] of [['stand',{tackle:true},false],['slide',{slide:true},false],['intercept',{intercept:true,jockey:true},true]]){
   l.setWorkshop('lab-defense')
   if(serve)l.serveNew('defense')
   if(serve)seg(7,{jockey:true})
   seg(1,input)
   const f=seg(46,serve?{jockey:true}:z)
   results.defense[kind]={action:f.labAction,failed:f.failed,p:f.p,ball:f.ball}
  }
  l.setWorkshop('lab-defense')
  const d=seg(27,{z:.6,jockey:true})
  results.defense.jockey={lateral:d.p.z,facing:d.p.fx,speed:Math.hypot(d.p.vx,d.p.vz)}
  return results
 })
 const c=Object.fromEntries(Object.entries(r.ground).map(([k,v])=>[k,{action:v.action,air:v.air,z:v.z,roll:v.roll,failed:v.failed}]))
 const d=Object.fromEntries(Object.entries(r.aerial).map(([k,v])=>[k,{action:v.action,last:v.trace.at(-1),first:v.trace[0]}]))
 const g=Object.fromEntries(Object.entries(r.grip).map(([k,v])=>[k,{strength:v.strength,gap:v.gap,offset:v.offset,touches:v.touches}]))
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/lab-actions.json',JSON.stringify({results:r,err},null,2))
 console.log(JSON.stringify({g,c,d,defense:r.defense,err},null,2))
 await page.tap('#workshop')
 await page.selectOption('#lab-workshop','finish')
 await page.selectOption('#shot-style','curl-ground')
 await page.screenshot({path:'captures/lab/lab-v2-workshops.png'})
 await page.tap('#close-workshop')
 await page.tap('#lab-pad [data-act="shoot"]')
 const mobile=await page.evaluate(()=>{
  const l=window.__lab
  const i=l.sample();l.advance(1,i);return {input:i.shoot,action:l.advance(22,{x:0,z:0}).labAction}
 })
 if(process.env.TUNE!=='1'){
  assert(mobile.input&&mobile.action?.kind==='curl-ground','the actual mobile menu and shot button play the selected action')
  assert(g.light.strength>.9&&g.moderate.strength<g.light.strength&&g.deep.strength===0&&g.feint.strength===0)
  assert(g.light.gap<g.deep.gap&&g.light.offset>0&&g.left.offset<0)
  assert(r.grip.light.teleports===1&&r.grip.feint.touches===0)
  for(const [s,k] of Object.entries(r.ground))assert(k.action?.kind===s&&k.action.error<=.013,s)
  assert(c.ground.air<.22&&c['curl-ground'].air<.22&&c['outside-ground'].air<.22)
  assert(c.curl.air>.40&&c.outside.air>.30)
  assert(c.curl.action.spin*c.outside.action.spin<0&&c['pass-outside'].action.spin!==0)
  for(const [s,k] of Object.entries(r.aerial))assert(k.action?.kind===s,s)
  assert(d.header.action.vx>0&&d.knee.action.vy<0&&d.chest.action.vy<0&&d.head.action.vy<0)
  for(const s of ['stand','slide','intercept'])assert(r.defense[s].action?.kind===s,s)
  assert(r.defense.jockey.lateral>.15&&r.defense.jockey.facing>.96)
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
