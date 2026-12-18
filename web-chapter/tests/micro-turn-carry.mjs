import {createServer} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const server=await createServer({server:{port:0,host:'127.0.0.1',hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
let report={},errors=[]
try{
 for(const before of [false,true]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(server.resolvedUrls.local[0]+'lab.html?test'+(before?'&virage=avant':''))
  await page.waitForFunction(()=>window.__lab&&window.__lab.pose().astra)
  report[before?'before':'after']=await page.evaluate(()=>{
   const l=window.__lab
   const tick=(x,z,fine=false,sprint=false)=>{
    l.series(1,{x,z,fine,sprint})
    const s=l.snapshot();return {...s,feet:l.pose().feet}
   }
   const count=(arr)=>arr.reduce((s,c)=>(s[c.surface]=(s[c.surface]||0)+1,s),{})
   function arc(strength,dir,fine=false,angle=Math.PI*2){
    l.reset();l.ballProbe(.34,.145,0,0)
    for(let i=0;i<32;i++)tick(strength,0,fine)
    const begin=l.snapshot(), trace=[]
    for(let i=0;i<120;i++){
     const a=dir*(i+1)/120*angle
     trace.push(tick(strength*Math.cos(a),strength*Math.sin(a),fine))
    }
    const s=trace.at(-1),actions=s.contacts.slice(begin.contacts.length)
    let jumps=0, lifts=0, peakV=0,maxAccel=0
    for(const j of [0,1]){
     let last2=trace[0].feet[j][1],last=last2
     for(const f of trace.slice(1)){
      const y=f.feet[j][1],dv=y-last;peakV=Math.max(peakV,Math.abs(dv));jumps+=+(Math.abs(dv)>.026);lifts+=+(y>.146&&last<=.146)
      maxAccel=Math.max(maxAccel,Math.abs(dv-(last-last2)))
      last2=last;last=y
     }
    }
    const maxGap=Math.max(...trace.map(x=>x.gap))
    const meanGap=trace.slice(15).reduce((a,b)=>a+b.gap,0)/105
    const landings=trace.filter(x=>x.plan?.landing&&x.plan.hold>.109&&x.plan.hold<.126).map(x=>{
     const side=x.plan.side, foot=x.feet[side===1?0:1], support=x.feet[side===1?1:0]
     const yaw=x.plan.landing.yaw-side*.055
     const c=Math.cos(yaw),s=Math.sin(yaw)
     return {surface:x.plan.surface,side,y:foot[1],
      targetFlank:side*((x.plan.landing.x-x.ball.x)*c-(x.plan.landing.z-x.ball.z)*s),
      foreGap:(x.plan.landing.x-x.p.x)*s+(x.plan.landing.z-x.p.z)*c,
      ballSide:side*((x.ball.x-x.p.x)*c-(x.ball.z-x.p.z)*s),
      flank:side*((foot[0]-x.ball.x)*c-(foot[2]-x.ball.z)*s),
      separation:side*((foot[0]-support[0])*c-(foot[2]-support[2])*s)}
    })
    return {landings,jumps,lifts,peakV,maxAccel,meanGap,maxGap,contacts:actions.length,surfaces:count(actions),fail:s.failed-begin.failed,
      moved:Math.hypot(s.p.x-begin.p.x,s.p.z-begin.p.z),gaps:trace.filter((_,i)=>!(i%10)).map(x=>x.gap),grip:s.gripNow,
      details:actions.map(e=>({side:e.side,surface:e.surface,time:e.time,gap:e.gap,error:e.error})),
      trace:trace.map(x=>[x.feet[0][1],x.feet[1][1],x.plan?.surface??null,x.plan?.hit??null,x.gap])}
   }
   const arcs={}
   for(const strength of [.13,.17,.22])for(const dir of [-1,1])arcs[`${strength}/${dir}`]=arc(strength,dir)
   const f1=arc(.19,1,true)
   const half=[arc(.19,-1,false,Math.PI),arc(.19,1,false,Math.PI)]
   l.reset()
   let s
   for(let i=0;i<108;i++)s=tick(.97,0,false,true)
   return {arcs,half,f1,sprint:{x:s.ball.x,speed:s.p.vx,surfaces:count(s.contacts),exits:s.contacts.map(c=>c.exit)},
    fine:arc(.19,1,true).contacts}
  })
  await page.close()
 }
 mkdirSync('captures/lab',{recursive:true})
 writeFileSync('captures/lab/micro-turn-carry.json',JSON.stringify(report,null,2))
 const small=({trace,details,...r})=>r
 for(const [k,r] of Object.entries(report))console.log(JSON.stringify({k,arcs:Object.fromEntries(Object.entries(r.arcs).map(([k,x])=>[k,small(x)])),half:r.half.map(small),f1:small(r.f1),sprint:r.sprint},null,2))
 const {after:a,before:b}=report
 const as=Object.values(a.arcs),bs=Object.values(b.arcs)
 const sum=(arr,key)=>arr.reduce((s,v)=>s+v[key],0)
 assert(sum(as,'jumps')<sum(bs,'jumps')*.60,'fewer abrupt vertical ankle motions')
 for(const [i,t] of as.entries()){
  assert(t.contacts>=1&&!t.fail&&t.grip===0)
  assert(t.meanGap<=bs[i].meanGap+.02)
  assert(!t.surfaces.laces,'micro contact surface determined by turn relative to active foot')
  assert(t.details.every(e=>e.error<=.013))
 }
 assert(a.half[0].surfaces.inside>=1&&a.half[0].contacts<b.half[0].contacts)
 assert(a.half[1].surfaces.outside>=1&&a.half[1].contacts<b.half[1].contacts)
 const landings=[...as,...a.half].flatMap(x=>x.landings)
 const inside=landings.filter(x=>x.surface==='inside'),outside=landings.filter(x=>x.surface==='outside')
 assert(inside.length>=4&&outside.length>=4)
 assert(inside.filter(x=>x.flank>.022).length>=inside.length*.82)
 assert(outside.filter(x=>x.flank<-.028).length>=outside.length*.70)
 assert(landings.every(x=>x.separation>.046&&x.y<.14))
 assert.equal(a.f1.contacts,0)
 assert(a.sprint.surfaces.outside>=3&&Math.abs(a.sprint.speed-b.sprint.speed)<.001)
 assert.equal(a.sprint.exits.length,b.sprint.exits.length)
 for(const [i,exit] of a.sprint.exits.entries())assert(Math.abs(exit-b.sprint.exits[i])<.001)
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
