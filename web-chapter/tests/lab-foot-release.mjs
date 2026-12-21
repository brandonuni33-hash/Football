import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const readings={}
const variants=(process.env.STP_MODES??'avant,foulee').split(',')
try {
 for(const mode of variants){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>1)
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test&essai=45&vue=feet&roulement=deux-appuis&touche=franche&crochet=appui&appui-visuel='+mode+(mode==='cuir'?'&cuir=avant':''))
  await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  readings[mode]=await page.evaluate(()=>{
   const a=window.__lab,rows=[]
   const dir=(f,g=0)=>({x:f*Math.cos(g),z:f*Math.sin(g),analogMovement:true})
   for(const foot of [-1,1]){
    if(a.snapshot().footProfile.dominantFoot!==foot) document.querySelector('#foot').click()
    for(const [id,parts] of [
     ['lent',[[120,dir(.21)]]],['droit32',[[125,dir(.32)]]],
     ['45-g',[[50,dir(.32)],[75,dir(.32,-Math.PI/4)]]],['45-d',[[50,dir(.32)],[75,dir(.32,Math.PI/4)]]],
     ['arrêt',[[44,dir(.27)],[35,dir(0)],[46,dir(.27)]]],
     ['sprint',[[38,dir(.38)],[72,{...dir(.98),sprint:true}]]],
     ['fin',[[32,dir(.27)],[55,{...dir(.27),fine:true}],[38,dir(.27)]]],
    ]){
     a.reset();const path=[]
     for(const [n,input] of parts)for(let i=0;i<n;i++){
      const s=a.advancePose(input),g=a.continuityPose()
      path.push({state:[s.p.x,s.p.z,s.ball.x,s.ball.y,s.ball.z,s.ball.vx,s.ball.vz,s.contacts.length,s.carrier,s.positionUpdates],
       shoe:a.shoePositions?.()??a.visibleLegs().ankles,foot:g.feet,support:g.appui,plan:s.plan,gap:s.gap,gait:g.phase,
       shoeGap:a.exactLeatherGap(),calf:a.visibleLegDepth(),align:a.visualAnkleGap?.()})
     }
     rows.push({id,foot,path,last:a.snapshot()})
    }
   }
   return rows
  })
  console.error('mesures collectées',mode)
  if(process.env.STP_CAPTURE&&mode!=='cuir'){
   await mkdir(process.env.STP_CAPTURE,{recursive:true})
   await page.evaluate(()=>{const a=window.__lab;if(a.snapshot().footProfile.dominantFoot!==-1)document.querySelector('#foot').click();a.contactReplay('deux-pas-45',true)})
   for(let frame=4;frame<=125;frame+=4){
    const encoded=await page.evaluate(n=>{const a=window.__lab;while(a.replayState().tick<n)document.querySelector('#validation-frame').click()
     return document.querySelector('canvas').toDataURL('image/jpeg',.88).split(',')[1]},frame)
    if(encoded)await writeFile(process.env.STP_CAPTURE+'/'+mode+'-'+String(frame).padStart(3,'0')+'.jpg',Buffer.from(encoded,'base64'))
   }
  }
  assert.deepEqual(errors,[]);await page.close()
 }
 const base=readings.avant
 const percentile=(xs,p)=>xs.toSorted((a,b)=>a-b)[Math.min(xs.length-1,Math.floor(xs.length*p))]??0
 const stats=(row)=>{
  const sums=[],steps=[],planted=[],reversals=[]
  let penetration=0
  for(let i=2;i<row.path.length;i++){
   const [c,b,a]=[row.path[i],row.path[i-1],row.path[i-2]]
   const same=c.state[7]===b.state[7]&&b.state[7]===a.state[7]
   if(!same)continue
   penetration=Math.max(penetration,-c.shoeGap,c.calf)
   for(let k=0;k<2;k++){
    const [v,w,y]=[c,b,a].map(t=>t.shoe[k])
    const shift=Math.hypot(v[0]-w[0],v[1]-w[1],v[2]-w[2])
    if(c.gap<.52){
     sums.push(Math.hypot(v[0]-2*w[0]+y[0],v[1]-2*w[1]+y[1],v[2]-2*w[2]+y[2]))
     steps.push(shift)
     if(!c.plan&&!b.plan&&!a.plan)reversals.push(Math.hypot(v[0]-2*w[0]+y[0],v[1]-2*w[1]+y[1],v[2]-2*w[2]+y[2]))
     if(c.support===b.support&&c.support===(k===0?1:-1))planted.push(shift)
    }
   }
  }
  return {snap:percentile(sums,.95),noPlan:percentile(reversals,.95),plant:percentile(planted,.95),max:Math.max(...steps),penetration}
 }
 for(const [mode,rows] of Object.entries(readings)){
  for(const [i,row] of rows.entries()){
   {
    assert.deepEqual(row.path.map(x=>x.state),base[i].path.map(x=>x.state),mode+' '+row.id+' ball physics changed')
    assert.deepEqual(row.last.contacts,base[i].last.contacts)
   }
   if(mode==='foulee'&&['droit32','45-g','45-d'].includes(row.id)){
    const before=stats(base[i]),after=stats(row)
    assert.ok(after.snap<before.snap*.98, mode+' '+row.id+' p95 did not improve')
    assert.ok(after.max<=before.max+.001,mode+' '+row.id+' max regressed')
    assert.ok(after.penetration<=before.penetration+.001,mode+' '+row.id+' extra visual overlap')
   }
   console.log(mode,row.foot,row.id,JSON.stringify(Object.fromEntries(Object.entries(stats(row)).map(([k,v])=>[k,Math.round(v*10000)/10]))))
  }
 }
 if(process.env.STP_TRACE)await writeFile(process.env.STP_TRACE,JSON.stringify(readings))
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
