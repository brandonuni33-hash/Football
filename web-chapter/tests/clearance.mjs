import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await createServer({plugins:[{name:'probe',transform(code,id){if(id.endsWith('dribble-lab.ts'))return code+';window.probe=()=>actor.root.getObjectByName("Quartier")'}}],server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
await page.goto(server.resolvedUrls.local[0]+'lab.html?test')
await page.waitForFunction(()=>window.__lab)
const results=await page.evaluate(()=>{
 const l=window.__lab,mesh=window.probe(),pos=mesh.geometry.attributes.position
 const indices=Array.from({length:pos.count},(_,i)=>i).filter(i=>pos.getY(i)<.11)
 let flex=0
 const vertex=mesh.position.clone(),ball=vertex.clone(),rows=[]
 for(const [name,x,z,n] of [['walk',.38,0,300],['jog',.7,0,300],['run',1,0,300],['sprint',1,0,240],['slalom',.55,.55,240],['tight',.12,.84,210]]){
  l.reset()
  let max=0,over=0,far=0
  for(let i=0;i<n;i++){
   const r=l.series(1,{x,z:i<55?0:z*(Math.floor((i-55)/24)%2?-1:1),sprint:name==='sprint'})[0]
   flex=Math.max(flex,Math.abs(mesh.skeleton.getBoneByName('left_toe')?.rotation.x||0))
   const b=l.snapshot().ball
   ball.set(b.x,b.y,b.z);let d=1
   for(const j of indices){
    mesh.getVertexPosition(j,vertex).applyMatrix4(mesh.matrixWorld)
    d=Math.min(d,vertex.distanceToSquared(ball))
   }
   const mm=(.115-Math.sqrt(d))*1000
   if(mm>5)over++
   max=Math.max(max,mm);far=Math.max(far,r.gap)
  }
  const s=l.snapshot(),hits=s.contacts.filter(h=>h.time>1)
  rows.push({name,n,over,maxMM:+max.toFixed(2),gap:+far.toFixed(2),touches:s.contacts.length,interval:+((hits.at(-1)?.time-hits[0]?.time)/(hits.length-1)).toFixed(3)})
 }
 return {flex,bones:mesh.skeleton.bones.length,vertices:indices.length,rows}
})
console.log(JSON.stringify(results))
const [walk,jog,run,sprint]=results.rows
if(results.bones!==21||results.flex<.03||results.rows.some(r=>r.over>0))throw Error('rig or overlap')
if(!(jog.interval<run.interval&&run.interval<walk.interval&&walk.interval<sprint.interval&&sprint.gap>run.gap&&sprint.gap<1))throw Error('pace')
if(errors.length)throw Error(errors.join())
}finally{await browser.close();await server.close()}
