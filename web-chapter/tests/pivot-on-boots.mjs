import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const err=[]
 page.on('pageerror',e=>err.push(String(e)))
 page.on('response',r=>{if(r.status()>=400)err.push(r.status()+' '+r.url())})
 const url=server.resolvedUrls.local[0]+'lab.html?test'
 const all={}
 for(const [name,query] of [['v16','&pivot=v1.6'],['v17','']]){
  await page.goto(url+query)
  await page.waitForFunction(()=>window.__lab)
  all[name]=await page.evaluate(()=>{
   const l=window.__lab
   const cmd=(a,m)=>({x:Math.sin(a)*m,z:Math.cos(a)*m,fine:true})
   const arc=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
   const initial=Math.PI/2
   const row=()=>{
    const p=l.pose(),s=l.snapshot(),shoes=l.visibleFootHeadings()
    return {yaw:p.yaw,shoes,planted:p.microPlant,side:p.rhythmSide,phase:p.microPhase,anchors:p.anchorYaw,w:p.microWeight,root:p.root,support:s.support,hits:s.contacts.length}
   }
   const frames=(inputs)=>inputs.map(i=>{l.series(1,i);return row()})
   const flat=(start,samples)=>{
    const seq=[start,...samples],full=[0,0],planted=[0,0],peak=[0,0],end=[0,0]
    let torso=0,trans=0,count=0,slip=0,maxYaw=0,maxArc=0
    for(let i=1;i<seq.length;i++){
     const a=seq[i-1],b=seq[i],delta=arc(b.yaw,a.yaw);torso+=delta;maxYaw=Math.max(maxYaw,Math.abs(delta))
     trans=Math.max(trans,Math.hypot(b.root[0]-start.root[0],b.root[1]-start.root[1]))
     for(let j=0;j<2;j++){
      const difference=arc(b.shoes[j],a.shoes[j])
      full[j]+=difference
      peak[j]=Math.max(peak[j],Math.abs(arc(b.yaw,b.shoes[j])))
      if(b.w>.8&&a.w>.8&&a.planted[j]&&b.planted[j]){
       planted[j]=Math.max(planted[j],Math.abs(difference))
       slip=Math.max(slip,Math.abs(arc(b.anchors[j],a.anchors[j])))
      }
      maxArc=Math.max(maxArc,Math.abs(difference))
     }
     if(a.side!==b.side)count++
    }
    const last=seq.at(-1)
    for(let j=0;j<2;j++)end[j]=Math.abs(arc(last.yaw,last.shoes[j]))
    return {torso,full,peak,end,count,slip,trans,planted,maxArc,maxYaw,hits:last.hits}
   }
   const circles=[]
   for(const mag of [.112,.17,.285])for(const sign of [-1,1])for(const ball of [false,true]){
    l.reset();if(!ball)l.ballProbe(0,6.45,0,0)
    l.series(26,cmd(initial,mag))
    const start=row()
    const clockwise=Array.from({length:171},(_,i)=>cmd(initial+sign*(i+1)*Math.PI*2/171,mag))
    const samples=frames(clockwise.concat(Array.from({length:12},()=>cmd(initial,mag)),Array.from({length:29},()=>cmd(0,0))))
    circles.push({mag,sign,ball,result:flat(start,samples)})
   }
   l.reset();l.ballProbe(0,6.45,0,0);l.series(24,cmd(initial,.15))
   const start=row()
   const square=[]
   for(const a of [initial+1.57,initial+3.14,initial+4.71,initial+6.283])
    square.push(...Array.from({length:24},()=>cmd(a,.155)),...Array.from({length:9},()=>cmd(0,0)))
   const snap=flat(start,frames(square))
   return {circles,snap,rig:document.querySelector('#lab-world').dataset.rig}
  })
 }
 const stat=(version)=>{
  const all=version.circles.map(c=>c.result)
  const near=version.circles.filter(c=>c.mag<.12)
  return {avgPeak:all.reduce((a,b)=>a+Math.max(...b.peak),0)/all.length,
   maxPeak:Math.max(...all.flatMap(b=>b.peak)),maxEnd:Math.max(...all.flatMap(b=>b.end)),
   topShoePlantedStep:Math.max(...all.flatMap(b=>b.planted)),topAnchorStep:Math.max(...all.map(b=>b.slip)),
   topSingleYaw:Math.max(...all.map(b=>b.maxYaw)),lowInputRange:near.map(c=>[c.sign,c.ball,c.result.trans,c.result.torso,c.result.full]),
   minBootSweep:Math.min(...version.circles.flatMap(c=>c.result.full.map(x=>x*c.sign))),
   minTorsoSweep:Math.min(...version.circles.map(c=>c.result.torso*c.sign)),snap:version.snap}
 }
 const stats={v16:stat(all.v16),v17:stat(all.v17)}
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/pivot-boots.json',JSON.stringify({stats,all,err}))
 await page.evaluate(()=>{const l=window.__lab;l.reset();document.querySelector('#camera').click();l.advance(27,{x:.13,z:0,fine:true});l.advance(28,{x:-.06,z:.112,fine:true})})
 await page.screenshot({path:'captures/lab/yanis-v17-pivot.png'})
 console.log(JSON.stringify({stats,err},null,2))
 if(process.env.TUNE!=='1'){
  const n=stats.v17,b=stats.v16
  assert.equal(all.v17.rig,'stp-humanoid-v2.1')
  assert(n.minTorsoSweep>5.5&&n.minBootSweep>5.35,'both actual shoes complete the turn')
  assert(n.lowInputRange.every(a=>a[2]<.22),'lowest stick makes a nearly stationary pivot')
  assert(n.maxPeak<1.38&&n.avgPeak<b.avgPeak)
  assert(n.maxEnd<.42&&n.topAnchorStep<.035&&n.topShoePlantedStep<.03)
  assert(n.snap.end.every(x=>x<.55)&&n.snap.full.every(x=>x>5.5))
  assert(n.topSingleYaw<.17)
  assert(all.v17.circles.every(c=>c.result.hits===0))
  assert.deepEqual(err,[])
 }
}finally{await browser.close();await server.close()}
