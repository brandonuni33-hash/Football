import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
const variants=(process.env.STP_MODES??'avant,candidat').split(',')
try {
 for(const mode of variants){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel=foulee&intention=complet&couloir='+mode)
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[mode]=await page.evaluate(()=>{
   const a=window.__lab,z=[]
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot)document.querySelector('#foot').click()
    for(const force of [.18,.27,.34])for(const side of [-1,1]) for(const type of ['opposé','ballon-transversal','crochets']){
     a.reset()
     const input={x:force,z:0,analogMovement:true}
     if(type==='opposé')a.ballProbe(.405,side*.205,0,0)
     else if(type==='ballon-transversal'){a.series(18,input);a.ballProbe(.065,side*.53,.15,-side*3.1)}
     const initial=a.ballDepth()
     if(type!=='crochets'&&initial>.001)throw new Error('Ballon de test initialement enfoncé : '+type+' '+initial)
     let max=0,deep=0,shoe=0,calf=0,cross=0,contacts=0,largest=null,minPace=9,events=[]
     for(let i=0;i<90;i++){
      const direction=type==='crochets'?([0,1.18,-.98,1.48,-1.30,0][Math.min(5,Math.floor(i/14))]*side):0
      const s=a.advancePose({x:force*Math.cos(direction),z:force*Math.sin(direction),analogMovement:true})
      const f=a.continuityPose()
      const phys=a.ballDepth()
      if(phys>max){max=phys;largest={i,s:s.plan,ball:s.ball,gap:s.gap}}
      if(phys>.004)deep++
      shoe=Math.max(shoe,-a.exactLeatherGap());calf=Math.max(calf,a.visibleLegDepth())
      if((f.feet[0][0]-f.feet[1][0])*Math.cos(f.yaw)-(f.feet[0][2]-f.feet[1][2])*Math.sin(f.yaw)<-.012)cross++
      if(i<14&&type==='ballon-transversal')minPace=Math.min(minPace,Math.hypot(s.ball.vx,s.ball.vz))
      if(s.contacts.length>contacts){contacts=s.contacts.length;events.push(i)}
     }
     z.push({foot,force,side,type,max,deep,shoe,calf,cross,contacts,largest,events,minPace})
    }
   }
   return z
  })
  for(const type of ['opposé','ballon-transversal','crochets']){
   const x=readings[mode].filter(x=>x.type===type)
   console.log(mode,type,JSON.stringify({cases:x.length,physicalMax:Math.max(...x.map(x=>x.max)),depthFrames:x.reduce((n,x)=>n+x.deep,0),shoeMax:Math.max(...x.map(x=>x.shoe)),calfMax:Math.max(...x.map(x=>x.calf)),cross:x.reduce((n,x)=>n+x.cross,0),contacts:x.reduce((n,x)=>n+x.contacts,0),stopped:x.filter(x=>x.minPace<1).length}))
  }
  await page.close()
 }
 assert.equal(readings.avant.length,Object.values(readings).at(-1).length)
 if(process.env.STP_TRACE)await writeFile(process.env.STP_TRACE,JSON.stringify(readings))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
