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
 await v.stadium(prof)
 const m=await createMatch()
 v.renderMatch(m,0,true)
 const h=m.players[0],root=v.team[0].root
 const draw=v.renderer.render.bind(v.renderer)
 v.renderer.render=()=>{}
 const log=[]
 for(let i=0;i<216;i++){
  m.step(1/60,{x:i<160?.63:0,z:i<70?0:i<100?.5:i<135?-.6:0})
  v.renderMatch(m,1/60)
  const boot=h.boot
  if(boot&&Math.abs(boot.age)<.001){
   const f=root.getObjectByName(boot.side===1?'left_foot':'right_foot')
   const foot=f.localToWorld(f.position.clone().set(0,-.04,.105))
   log.push([i,boot.side,boot.surface,Math.round(100*Math.hypot(foot.x-m.ball.x,foot.y-.14,foot.z-m.ball.z))])
  }
  if(i%2===0){
   cam.position.set(h.x+.95,1.53,h.z+3.98);cam.lookAt(h.x+.18,.86,h.z)
   draw(v.pitch,cam)
   await snap(String(i/2).padStart(4,'0'))
  }
 }
 m.dispose()
 return log
})
console.log(log)
writeFileSync(out+'/trace.json',JSON.stringify(log))
}finally{await browser.close();await server.close()}
