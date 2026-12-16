// Replays actual Rapier matches. Only the inspection camera is injected, never a pose or score.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const root=resolve(process.argv[2]||'.'), out=resolve(process.argv[3]||'captures/v2')
mkdirSync(out,{recursive:true})
const server=await createServer({root,server:{port:0,host:'127.0.0.1'},logLevel:'error',plugins:[{
 name:'inspection',enforce:'pre',transform(code,id){
 if(id.endsWith('/src/view.ts'))return code+'\nexport {renderer,cam,pitch,team,dressing,preview}'
 }}]})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:640,height:540}})
p.on('pageerror',console.error)
p.on('console',e=>{if(e.type()==='error')console.error(e.text())})
await p.route('**/studio',r=>r.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:640px;height:540px}</style><canvas id="world"></canvas>'}))
await p.goto(server.resolvedUrls.local[0]+'studio')
await p.exposeFunction('save',(name,data)=>writeFileSync(out+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64')))
const log=await p.evaluate(async quick=>{
 const v=await import('/src/view.ts')
 const {createMatch}=await import('/src/sim.ts')
 const prof={skin:2,tint:0,hair:2,height:168,weight:56,foot:'Droit'}
 const c=document.querySelector('canvas'), snap=id=>window.save(id,c.toDataURL('image/jpeg',.952))
 await v.showHero(prof)
 for(let i=0;i<30;i++)v.portraitFrame(1/60)
 const cam=v.cam.clone()
 cam.fov=29;cam.updateProjectionMatrix()
 for(let n=0;n<6;n++){
  await v.showHero({...prof,hair:n,skin:[1,0,2,3,2,1][n]})
  v.portraitFrame(.016)
  cam.position.set(-.04,1.52,1.07);cam.lookAt(0,1.446,0)
  v.renderer.render(v.dressing,cam);await snap('portrait'+n)
 }
 await v.stadium(prof)
 const history=[],frames=[]
 let frame=0
 const orig=v.renderer.render.bind(v.renderer)
 for(let segment=0;segment<3;segment++){
 const m=await createMatch()
 v.renderer.render=orig
 v.renderMatch(m,0,true)
 const h=m.players[0],root=v.team[0].root
 const feet=['left_foot','right_foot'].map(n=>root.getObjectByName(n))
 const length=[168,144,168][segment]
 for(let i=0;i<length;i++){
 const input=segment===0?{x:i<125?1:0,z:0,sprint:i>=64,shoot:i===94}:
 segment===1?{x:1,z:0,sprint:i>=64,feint:i===63,pass:i===98}:
 {x:i<60?.36:i<100?1:-1,z:i>130?.4:0,sprint:i>=65,pass:i===53,brake:i>135}
 m.step(1/60,input)
 if(m.events.length)history.push([segment,i,m.events.map(e=>e.type+'-'+e.player)])
 const capture=i%2===0&&(!quick||[0,38,64,78,94,100,110,120,128].includes(i))
 v.renderer.render=()=>{}
 v.renderMatch(m,1/60)
 root.updateMatrixWorld(true)
 const footPos=feet.map(f=>[.0,.13].map(z=>f.localToWorld(f.position.clone().set(0,-.077,z)).toArray()))
 frames.push([segment,i,h.action,h.x,h.z,h.vx,h.vz,m.ball.x,m.ball.z,...footPos])
 if(capture){
  const angle=segment===1?1.12:.30
  cam.position.set(h.x+angle,1.23,h.z+4.25);cam.lookAt(h.x+.23,.92,h.z)
  orig(v.pitch,cam)
  await snap(String(frame).padStart(4,'0'))
  if(i===94){orig(v.pitch,v.cam);await snap('match'+segment)}
 }
 if(i%2===0)frame++
 }
 m.dispose()
 }
 return {history,frames}
},!!process.env.QUICK)
console.log(log.history);writeFileSync(out+'/trace.json',JSON.stringify(log))
}finally{await browser.close();await server.close()}
