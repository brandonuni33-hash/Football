// Continuous CPU versus AI. No timeline, no forced actions or replayed poses.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const root=resolve(process.argv[2]||'.'),out=process.argv[3]||'captures/live3'
mkdirSync(out,{recursive:true})
const server=await createServer({root,server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:720,height:405},hasTouch:false})
 p.on('pageerror',console.error)
 await p.route('**/record',r=>r.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:720px;height:405px}</style><canvas id="world"></canvas>'}))
 await p.goto(server.resolvedUrls.local[0]+'record')
 await p.exposeFunction('save',(n,data)=>writeFileSync(out+'/'+String(n).padStart(4,'0')+'.jpg',Buffer.from(data.split(',')[1],'base64')))
 console.log(await p.evaluate(async()=>{
  const v=await import('/src/view.ts'),{createMatch}=await import('/src/sim.ts')
  await v.stadium({skin:2,tint:0,hair:2,height:168,weight:56,foot:'Droit'})
  v.graphics(true);v.graphics(true)
  const m=await createMatch(), c=document.querySelector('canvas'),events=[]
  v.renderMatch(m,0,true)
  let cooldown=0
  for(let n=0;n<360;n++){
   const h=m.players[0], dx=m.ball.x-h.x,dz=m.ball.z-h.z,d=Math.hypot(dx,dz)||1
   const attack=m.receiving||m.owner===0, ally=m.owner===1||m.owner===2
   const pressure=Math.min(...m.players.slice(3,6).map(p=>Math.hypot(p.x-h.x,p.z-h.z)))
   const shot=h.hasBall&&h.x>8,pass=h.hasBall&&!shot&&pressure<1.6
   const tackle=!attack&&!ally&&m.owner>=3&&d<.94
   const call=ally&&!m.receiving&&pressure>2.2&&d<11
   const command=cooldown--<=0
   if(command&&(shot||pass||tackle||call))cooldown=13
   const x=attack?1:ally?.64:dx/d,z=attack?-h.z*.09:ally?(h.z>0?.46:-.46):dz/d
   const scale=Math.max(1,Math.hypot(x,z))
   m.step(1/30,{x:x/scale,z:z/scale,sprint:attack?pressure>2.3:d>1.8,shoot:command&&shot,pass:command&&pass,tackle:command&&tackle,call:command&&call})
   for(const e of m.events)events.push([n,e.type,e.player])
   v.renderMatch(m,1/30)
   await window.save(n,c.toDataURL('image/jpeg',.92))
  }
  m.dispose();return events
 }))
}finally{await browser.close();await server.close()}
