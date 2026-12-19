import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const cases=[...([.055,.08,.105,.18].flatMap(m=>[-1,1].map(s=>({m,s,curve:true})))),{m:.10,s:1,curve:false},{m:.18,s:-1,curve:false}]
 const matrix=[]
 for(const mode of ['avant','corrigé']){
  const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>1})
  await p.goto(base+'lab.html?test&cuir='+encodeURIComponent(mode)+(process.env.STP_STRIDE==='1'?'&canal=candidate&pack=course-appuis':''))
  await p.waitForFunction(()=>window.__lab,null,{polling:100})
  if(mode==='corrigé'){
   const data=await p.evaluate(()=>[-1,1].map(x=>{window.__lab.reset();return window.__lab.feintAudit(x,20)}))
   for(const [j,rows] of data.entries()){
    const sign=j===0?1:-1
    assert(rows.slice(2,7).some(x=>x.lean*sign>.40))
    assert(rows.slice(9,16).some(x=>x.lean*sign<-.35))
    assert(rows.some(x=>x.clip?.key==='feint'&&x.clip.at>.70&&x.clip.mirror===(j===0)))
    assert.equal(rows.at(-1).bodyFeints,1)
    assert.equal(rows.at(-1).touches,0)
    assert(Math.hypot(rows[0].ball.x-rows.at(-1).ball.x,rows[0].ball.z-rows.at(-1).ball.z)<.025)
   }
   console.log('Astra : deux accents signés, effet miroir, une seule feinte par flick, zéro touche automatique.')
   if(process.env.STP_FEINT_SCREENSHOTS){
    await p.locator('#camera').click()
    await p.evaluate(()=>{const a=window.__lab;a.reset();a.advance(6,{x:0,z:0,techFeint:1});});
    await p.screenshot({path:'/tmp/stp-tac-appui.png'})
    await p.evaluate(()=>window.__lab.advance(7,{x:0,z:0}));
    await p.screenshot({path:'/tmp/stp-tac-sortie.png'})
   }
  }
  const rows=await p.evaluate(cases=>cases.map(({m,s,curve})=>{
   const a=window.__lab;a.reset()
   const out=[]
   for(let j=0;j<7;j++){
    const angle=(curve?j*.48:s*1.1)*s
    out.push(...a.leatherAudit(9,{x:Math.cos(angle)*m,z:Math.sin(angle)*m},2).samples)
   }
   return {m,s,curve,out}
  }),cases)
  matrix.push(rows)
  await p.close()
 }
 const physics=rows=>rows.map(r=>r.out.map(x=>[x.gap,x.touches]))
 assert.deepEqual(physics(matrix[0]),physics(matrix[1]),'le rendu du cuir ne déplace ni le ballon ni les contacts')
 const distances=rows=>rows.flatMap(r=>r.out.flatMap(x=>[x.left,x.right])).filter(x=>typeof x==='number')
 const summarize=rows=>{const n=distances(rows);return {samples:n.length,minMm:+(Math.min(...n)*1000).toFixed(2),underMinus4:n.filter(x=>x<-.004).length}}
 const before=summarize(matrix[0]),after=summarize(matrix[1])
 console.log(JSON.stringify({before,after},null,2))
 assert.equal(after.underMinus4,0)
 assert(after.minMm>=before.minMm)
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
