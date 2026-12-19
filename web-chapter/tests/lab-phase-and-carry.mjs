import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 page.on('pageerror',e=>console.error(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(process.env.STP_STRIDE==='1'?'&canal=candidate&pack=course-appuis':''))
 await page.waitForFunction(()=>window.__lab,null,{polling:100})
 const runs=await page.evaluate(()=>{
  const a=window.__lab
  const stop={x:0,z:0}
  const move=(degrees,m)=>{const t=degrees*Math.PI/180;return {x:Math.cos(t)*m,z:Math.sin(t)*m}}
  const scenarios=[
   ['latéral à 50 %',[[180,move(90,.50)]]],
   ['latéral opposé à 50 %',[[180,move(-90,.50)]]],
   ['demi-tour lent',[[50,move(0,.41)],[140,move(180,.50)]]],
   ['oblique arrière',[[180,move(140,.50)]]],
   ['angle droit après la marche',[[55,move(0,.39)],[140,move(90,.50)]]],
   ['reprise après arrêt',[[60,move(0,.45)],[50,stop],[150,move(-110,.49)]]],
   ['passage du cercle intérieur au trot lent',[[60,move(0,.18)],[60,move(0,.40)],[75,move(84,.51)]]],
   ['diagonale au pied gauche',[[60,move(0,.42)],[120,move(-132,.48)]]],
  ]
  return scenarios.map(([label,seq])=>{
   if(label.includes('pied gauche'))document.getElementById('foot').click()
   a.reset()
   let max=0,peakPace=0,drop=0,lost=null
   for(const [n,input] of seq)for(const s of a.series(n,input)){
    max=Math.max(max,s.gap);peakPace=Math.max(peakPace,s.pace)
    if(s.carrier!=='player'){drop++;lost??=s}
   }
   const s=a.snapshot()
   return {label,drop,peakGap:+max.toFixed(3),peakPace:+peakPace.toFixed(2),contacts:s.contacts.length,lost,gap:+s.gap.toFixed(3)}
  })
 })
 console.log(JSON.stringify(runs,null,2))
 if(process.env.STP_COMPARE_ONLY!=='1'){
  for(const scene of runs){
   assert.equal(scene.drop,0,scene.label)
   assert(scene.peakGap<.72,JSON.stringify(scene))
   assert(scene.contacts>=2,JSON.stringify(scene))
  }
  const state=await page.evaluate(()=>{
   const a=window.__lab;a.reset()
   a.advance(1,{x:0,z:0,pass:true})
   const pass=a.advance(35,{x:0,z:0})
   document.getElementById('duel').click()
   a.series(200,{x:.92,z:0,sprint:true})
   const steal=a.snapshot()
   return {passPhase:pass.phase,passOwner:pass.carrier,pass:pass.labAction?.kind,stealPhase:steal.phase,steals:steal.duel?.steals}
  })
  console.log(state)
  assert.equal(state.passPhase,'attack')
  assert.equal(state.passOwner,null)
  assert.equal(state.pass,'pass')
  assert.equal(state.stealPhase,'defend')
  assert(state.steals>=1)
 }
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
