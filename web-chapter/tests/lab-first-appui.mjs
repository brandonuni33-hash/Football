import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const results={}
try {
 for(const mode of ['avant','appui']){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&touche=franche&crochet='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  const grid=await page.evaluate(()=>{
    const a=window.__lab, rows=[]
    for(const foot of [-1,1]){
      if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
      for(const force of [.11,.18,.23])for(const turn of [-1,1])for(const when of [32,38,44,50]){
        a.reset()
        let firstAim=null, firstBall=null, firstContact=null,loss=0
        for(let i=0;i<when+48;i++){
          const was=a.snapshot(), ax=i<when?force:0, az=i<when?0:force*turn
          a.series(1,{x:ax,z:az,analogMovement:true})
          const s=a.snapshot()
          if(i>=when){
           const t=Math.round((i-when+1)*1000/60)
           if(firstAim===null && (s.p.z-was.p.z)*60*turn>.05) firstAim=t
           if(firstBall===null && s.ball.vz*turn>.1 && s.ball.vz*turn>=Math.abs(s.ball.vx)) firstBall=t
           if(!firstContact&&s.contacts.length>was.contacts.length){
             const c=s.contacts.at(-1)
             firstContact={t, axis:c.exitDir.z*turn, requested:c.requestZ*turn, foot:c.side, support:s.support}
           }
           loss+= +(s.carrier!=='player')
          }
        }
        rows.push({force,turn,foot,when,firstAim,firstBall,firstContact,loss})
      }
    }
    return rows
  })
  const med=a=>a.length?a.toSorted((x,y)=>x-y)[Math.floor(a.length/2)]:null
  const result={replays:grid.length,loss:grid.filter(x=>x.loss).length,
    contactMs:med(grid.flatMap(x=>x.firstContact?[x.firstContact.t]:[])),
    redirectedMs:med(grid.flatMap(x=>x.firstBall===null?[]:[x.firstBall])),
    wrongDirection:grid.filter(x=>x.firstContact&&x.firstContact.axis<Math.SQRT1_2).length,
    noTouch:grid.filter(x=>!x.firstContact).length,
    footOnSupport:grid.filter(x=>x.firstContact&&x.firstContact.foot===x.firstContact.support).length}
  results[mode]=result
  console.log(mode,JSON.stringify(result))
  assert.deepEqual(errors,[])
  await page.close()
 }
 const a=results.avant,b=results.appui
 assert.equal(b.replays,48)
 assert.equal(a.wrongDirection,6)
 assert.equal(b.wrongDirection,0)
 assert.equal(b.footOnSupport,0)
 assert.equal(b.loss,0)
 assert.ok(b.noTouch<=a.noTouch&&b.contactMs<=a.contactMs&&b.redirectedMs<=a.redirectedMs)
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
