import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const context=await browser.newContext({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const p=await context.newPage()
 await p.route('https://raw.githubusercontent.com/**',r=>r.abort())
 const urls=[];const errors=[]
 p.on('request',req=>urls.push(req.url()));p.on('pageerror',err=>errors.push(String(err)))
 await p.goto(base+'studio/')
 const dock=p.locator('#stp-studio-dock')
 await dock.getByRole('link',{name:'Tester avec le ballon'}).waitFor()
 await p.waitForFunction(()=>document.querySelector('#play')?.disabled===false)
 await dock.getByRole('link',{name:'Character Studio'}).click()
 await p.waitForFunction(()=>document.querySelector('#scene')?.dataset.stpRuntime==='yanis-studio-05')
 assert.equal(await p.locator('#scene canvas').count(),1)
 await p.getByLabel('Personnage jeu').selectOption('yanis-rig-v21')
 await p.waitForFunction(()=>document.querySelector('#scene')?.dataset.stpRuntime==='yanis-rig-v21')
 await p.getByLabel('Personnage jeu').selectOption('yanis-studio-05')
 await p.getByLabel('Canal des ressources').selectOption('candidate')
 await p.waitForFunction(()=>document.querySelector('select[aria-label="Animation jeu"]')?.value==='trot-06')
 await dock.locator('details').first().locator('summary').click()
 const stat=dock.locator('[data-stp-stat=vitesse]')
 await stat.fill('84');await stat.dispatchEvent('change')
 const href=await dock.getByRole('link',{name:'Duel 1v1'}).getAttribute('href')
 assert(href?.includes('pack=trot-06'))
 urls.length=0
 await p.goto(base.slice(0,-1)+href+'&test&trace')
 await p.waitForFunction(()=>window.__lab&&document.querySelector('#lab-world')?.dataset.stpPack==='trot-06')
 assert.equal(await p.locator('canvas').count(),1)
 assert.equal(await p.locator('.stp-technical').count(),1)
 assert.equal(await p.locator('#lab-world').getAttribute('data-stp-channel'),'candidate')
 assert(!urls.some(x=>x.includes('/studio/stpMaster')||x.includes('/studio/terrain.js')))
 const data=await p.evaluate(()=>{
  const lab=window.__lab
  const touch=lab.snapshot().duel
  const speedSetting=JSON.parse(localStorage['stp:dual-controls:v1']).vitesse
  lab.advance(45,{x:.61,z:0})
  return {duel:!!touch,speedSetting,clips:lab.astraBank().clips,graphics:lab.graphics(),physics:lab.snapshot().time}
 })
 assert(data.duel);assert.equal(data.speedSetting,84);assert(data.clips.includes('runFree'));assert(data.physics>=.7)
 await p.goto(base+'lab.html?stp=1&canal=stable&joueur=yanis-studio-05&pack=trot-06&test')
 await p.waitForFunction(()=>window.__lab&&document.querySelector('#lab-world')?.dataset.stpRejected)
 assert.equal(await p.locator('#lab-world').getAttribute('data-stp-pack'),'embedded')
 await p.route('**/stp-registry/packs/yanis-trot-06.1.json',r=>r.fulfill({body:'{"intentionally":"bad-artifact"}',contentType:'application/json'}))
 await p.goto(base.slice(0,-1)+href+'&test')
 await p.waitForFunction(()=>window.__lab&&document.querySelector('#lab-world')?.dataset.stpRejected)
 assert.equal(await p.locator('#lab-world').getAttribute('data-stp-channel'),'stable')
 await p.unroute('**/stp-registry/packs/yanis-trot-06.1.json')
 await p.goto(base+'lab.html?stp=1&canal=stable&joueur=yanis-studio-05&pack=course-05&test')
 await p.waitForFunction(()=>window.__lab&&document.querySelector('#lab-world')?.dataset.stpPack==='course-05')
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({referenceAstraStarted:true,data,rollback:'course-05',rejectedCandidate:true,corruptionFallback:true,errors},null,2))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
