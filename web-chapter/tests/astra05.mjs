import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const report={}
 mkdirSync('captures/lab',{recursive:true})
 for(const old of [true,false]){
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(old?'&yanis=v1':''))
  await page.waitForFunction(()=>window.__lab)
  report[old?'old':'latest']=await page.evaluate(()=>{
   const l=window.__lab,z={x:0,z:0},show=()=>l.view(),read=()=>l.astraBank()
   l.reset()
   const idle={bank:read(),gfx:l.graphics(),feet:l.visibleAnkles()}
   l.ballProbe(0,6.45,0,0)
   l.advance(25,{x:1,z:0,sprint:true})
   for(let i=0;i<5;i++)l.advance(1,{x:1,z:0,sprint:true})
   const run={bank:read(),shoulders:l.visibleShoulders(),feet:l.visibleAnkles(),gap:l.alignAstra()}
   l.reset()
   l.advance(18,{x:0,z:0,fine:true})
   const micro=read().frame
   l.advance(8,{x:0,z:.28,fine:true})
   const feint={frame:read().frame,touches:l.snapshot().contacts.length}
   l.setWorkshop('finish')
   l.advance(1,{...z,shoot:true})
   l.advance(9,z)
   const hit={event:l.snapshot().labAction,bank:read()}
   l.advance(12,z)
   const shot=l.snapshot().labAction
   l.setWorkshop('adaptive')
   l.advance(7,{x:.38,z:0})
   show()
   return {idle,run,micro,feint,hit,shot}
  })
  await page.screenshot({path:'captures/lab/astra05-'+(old?'before':'after')+'.png'})
 }
 console.log(JSON.stringify({report,err},null,2))
 writeFileSync('captures/lab/astra05.json',JSON.stringify({report,err}))
 const a=report.latest,b=report.old
 assert.equal(a.idle.bank.rig,'stp-humanoid-v2.1')
 assert.equal(b.idle.bank.rig,'stp-humanoid-v1')
 assert(a.idle.bank.clips.includes('shot')&&a.idle.bank.clips.includes('feint'))
 assert.equal(a.run.bank.frame?.key,'run')
 assert.equal(a.micro?.key,'micro')
 assert.equal(a.feint.frame?.key,'feint')
 assert.equal(a.feint.touches,0)
 assert.equal(a.hit.bank.frame?.key,'shot')
 assert.equal(a.shot?.kind,'laces')
 assert.deepEqual(a.shot,b.shot,'artist layer leaves verified physical contact and trajectory unchanged')
 assert(a.idle.gfx.triangles<90000&&a.idle.gfx.calls<60)
 assert.deepEqual(err,[])
}finally{await browser.close();await server.close()}
