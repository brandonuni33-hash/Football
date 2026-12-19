import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]+'lab.html?test&match=3v3'
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,viewport:{width:844,height:390}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1})
 for(const pattern of [0,1,2]){
  await page.goto(base)
  await page.waitForFunction(()=>window.__lab,null,{polling:100})
  await page.evaluate(()=>document.querySelector('#city-start').click())
  const r=await page.evaluate(pattern=>{
   const l=window.__lab
   let noContacts=0,previous=0,worst=0,last='',turnovers=0
   let lastKick=-100,lastTackle=-100,phase=''
   const moves=new Set()
   const highlights=[]
   for(let i=0;i<4400;i++){
    const s=l.snapshot(),match=l.city(),b=s.ball,p=s.p,own=match.owner===0
    if(match.phase==='end')break
    if(match.phase==='break'){
     l.series(3,{x:0,z:0});lastKick=lastTackle=i;continue
    }
    const ahead=pattern?.1:.22
    const dx=b.x-p.x+ahead*b.vx,dz=b.z-p.z+ahead*b.vz
    const d=Math.hypot(dx,dz)||.001
    const a=own?Math.atan2(-p.z,16-p.x)+Math.cos(i*.077)*.35:Math.atan2(dz,dx)
    const pace=own?.50+pattern*.09:d>2?.9:.46
    const input={x:Math.cos(a)*pace,z:Math.sin(a)*pace,analogMovement:true,sprint:d>4&&!own}
    if(own&&i-lastKick>11){
     if(p.x>(pattern===1?-1:3)){input.shoot=true;lastKick=i}
     else if(pattern===0&&i%23===20||pattern===2&&i%19===17){input.pass=true;lastKick=i}
    }else if(!match.attacking){
     if(d<1.18&&i-lastTackle>16){
      if(pattern===0)input.intercept=true
      if(pattern===1)input.tackle=true
      if(pattern===2)input.slide=true
      lastTackle=i
     }
     if(d<1.1)input.jockey=true
    }else if(!own&&i%65===0)input.call=true
    const {x,z,analogMovement,sprint,jockey}=input
    l.series(1,input);l.series(2,{x,z,analogMovement,sprint,jockey})
    if(match.contacts===previous)noContacts+=.05;else noContacts=0
    worst=Math.max(worst,noContacts);previous=match.contacts
    if(phase!==s.phase){turnovers++;phase=s.phase}
    if(s.labAction&&last!==s.labAction.kind){
     last=s.labAction.kind;moves.add(last)
     if(highlights.length<12)highlights.push([i,last])
    }
    if(!Number.isFinite(b.x+p.x+p.z+b.z))throw Error('Non-finite pose')
   }
   l.view()
   return {pattern,final:l.city(),moves:[...moves],turnovers,highlights,worst}
  },pattern)
  console.log(JSON.stringify(r))
  assert.equal(r.final.phase,'end')
  assert(r.worst<8,'No measured contact for eight simulated seconds under active pressure')
  assert(r.turnovers>1&&r.final.players.every(p=>p.distance>1))
  assert(r.final.players[0].contacts>0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
