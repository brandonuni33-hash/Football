import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]+'lab.html?match=3v3&test'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const issues=[]
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,viewport:{width:844,height:390}})
 page.on('pageerror',e=>issues.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 await page.goto(base);await page.waitForFunction(()=>window.__lab,null,{polling:100})
 await page.locator('#city-start').tap()
 const cases=[
  {name:'central direct',x:10,y:.34,z:0,speed:14,vy:.40,vz:0,result:'save'},
  {name:'ballon lent dans les jambes',x:14.15,y:.13,z:0,speed:1.55,vy:0,vz:0,result:'save'},
  {name:'central rapide',x:13,y:.22,z:.05,speed:19,vy:.07,vz:0,result:'save'},
  {name:'petit filet gauche',x:13,y:.20,z:-1.93,speed:19,vy:0,vz:0,result:'goal'},
  {name:'petit filet droit',x:13,y:.20,z:1.93,speed:19,vy:0,vz:0,result:'goal'},
  {name:'poteau haut',x:13,y:1.69,z:1.36,speed:20,vy:1.25,vz:0,result:'goal'},
  {name:'trajectoire large',x:13,y:.2,z:3.13,speed:16,vy:0,vz:0,result:'out'},
  {name:'centre haut hors cadre',x:13,y:2.39,z:.02,speed:17,vy:.7,vz:0,result:'out'},
  {name:'main ferme à mi-hauteur',x:10.7,y:1.26,z:.73,speed:14,vy:1.55,vz:0,result:'glove'},
  {name:'diagonale basse',x:9,y:.21,z:.85,speed:14,vy:.10,vz:-1.06,result:'save'},
 ]
 const results=await page.evaluate(cases=>{
  const l=window.__lab,idle={x:0,z:0},all=[]
  for(const side of [0,1]){
   const direction=side?-1:1
   for(const c of cases){
    l.reset()
    const before=l.city(),keeper=1-side
    const seq=[]
    l.cityShot(side,c.x*direction,c.y,c.z,c.speed*direction,c.vy,c.vz)
    let result='running',save=false,ball
    for(let i=0;i<70;i++){
     l.series(1,idle)
     const m=l.city()
     const s=l.snapshot();ball=s.ball
     if(m.keepers[keeper].saves>before.keepers[keeper].saves){result=m.keepers[keeper].gloveSaves>before.keepers[keeper].gloveSaves?'glove':'save';save=true;break}
     if(m.score[side]>before.score[side]){result='goal';break}
     if(m.phase==='break'||m.phase==='end'){result='out';break}
     seq.push([m.keepers[keeper].z,m.keepers[keeper].reach])
    }
    const after=l.city()
    all.push({name:c.name,side,result,expected:c.result,save,score:after.score,keepers:after.keepers,fields:after.players.length,ball,seq})
    if(after.phase==='break')for(let t=0;t<110&&l.city().phase==='break';t++)l.series(1,idle)
    if(l.city().phase==='end')document.querySelector('#city-start').click()
   }
  }
  return all
 },cases)
 for(const x of results){
  console.log(x.side,x.name,x.result,x.keepers.map(s=>[s.saves,s.gloveSaves]),x.ball.x.toFixed(2),x.ball.vx.toFixed(2))
  assert.equal(x.fields,6)
  assert(x.seq.every(([z])=>Math.abs(z)<=1.69))
  if(x.save)assert(x.ball.vx*(x.side?-1:1)<0)
 }
 assert.deepEqual(results.map(x=>x.result),results.map(x=>x.expected))
 assert.deepEqual(issues,[])
}finally{await browser.close();await server.close()}
