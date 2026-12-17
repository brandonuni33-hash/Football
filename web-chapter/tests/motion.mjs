// Browser rig regression. Synthetic velocities only for this test.
// The before/after film uses the real match in tests/film.mjs.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/rig',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
 await page.goto(server.resolvedUrls.local[0]+'rig')
 const report=await page.evaluate(async()=>{
  const {createActor,loadActors}=await import('/src/actors.ts')
  await loadActors()
  const cases=[
   ['idle',0,0],['walk',0,1.28],['run',0,2.42],['run',0,3.88],['sprint',0,5.63],
   ['brake',0,.82],['run',1.7,0],['run',-1.7,0],['run',0,-2],['turn',0,-2],
   ['dribble',0,3],['control',0,1.3],['pass',0,.45],['shoot',0,3.88],['shield',0,0],
   ['feint',0,1.45],['tackle',0,1],['save',0,0],['idle',0,0]]
  const rows=[]
  for(const hz of [30,60,120]){
   const actors=Array.from({length:8},(_,i)=>createActor(i,{left:i%2===1}))
   const dt=1/hz
   let min=Infinity,largestTurn=0,poses=0
   const samples=actors.map(a=>[a.root.getObjectByName('left_foot'),a.root.getObjectByName('right_foot')])
   const v=actors[0].root.position.clone()
   let elapsed=0,lowest=''
   for(const [action,vx,vz] of cases){
    for(let i=0;i<Math.round(hz*.65);i++){
     const now=performance.now()
     actors.forEach((a,index)=>{
      const r=a.root
      r.position.x+=vx*dt;r.position.z+=vz*dt
      const old=r.rotation.y
      const player={vx,vz,fx:0,fz:action==='turn'?-1:1}
      const ball={x:r.position.x,y:.14,z:r.position.z+.53,vx:0,vy:0,vz:0}
      a.update(dt,Math.hypot(vx,vz),action,0,i*dt,{player,ball,snap:false,quality:index%3})
      largestTurn=Math.max(largestTurn,Math.abs(old-r.rotation.y))
      r.updateMatrixWorld(true)
      poses++
     })
     elapsed+=performance.now()-now
     for(const pair of samples)for(const foot of pair)for(const z of [-.049,.157]){
      foot.localToWorld(v.set(0,-.076,z))
      if(!Number.isFinite(v.x+v.z+v.y))throw Error(action)
      if(v.y<min){lowest=action+' '+i+' '+samples.indexOf(pair)+' '+foot.name+' '+z;min=v.y}
     }
    }
   }
   rows.push({hz,poses,min,lowest,largestTurn,msPerEight:elapsed*8/poses})
   for(const a of actors)a.dispose()
  }
  return rows
 })
 console.table(report)
 for(const r of report){assert(r.min>=0);assert(r.largestTurn<=16/r.hz+.001)}
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
