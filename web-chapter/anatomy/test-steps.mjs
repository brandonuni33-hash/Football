import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'
const url=process.env.STP_ANATOMY_URL||'http://127.0.0.1:4218/anatomy/'
const out=process.env.STP_ANATOMY_OUT||'/tmp/stp-step-qa'
await mkdir(out,{recursive:true})
const proxy=process.env.STP_CHECK_PROXY&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined
const browser=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,proxy,args:[...chrome.args.filter(x=>!x.startsWith('--use-angle')&&!x.startsWith('--use-gl')),'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({ignoreHTTPSErrors:!!proxy,viewport:{width:852,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const r=await page.goto(url);assert.equal(r.status(),200)
 await page.waitForFunction(()=>window.stpAnatomy||document.querySelector('#error').textContent)
 assert.equal(await page.locator('#error').textContent(),'')
 const seek=async n=>{await page.locator('#seek').evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input'))},n);await page.waitForTimeout(100)}
 for(const n of [0,25,42,50,62,70]){
  await seek(n);await page.locator('canvas').screenshot({path:out+'/transfert-'+n+'.png'})
 }
 await page.getByLabel('Sens de départ').selectOption('-1')
 await seek(50);await page.locator('canvas').screenshot({path:out+'/transfert-miroir.png'})
 await page.getByLabel('Configuration droite').selectOption('E')
 await page.getByLabel('Mouvement').selectOption({label:'Course LF1'})
 await seek(9);await page.locator('canvas').screenshot({path:out+'/course-face.png'})
 await page.getByLabel('Caméra').selectOption('180')
 await page.getByRole('button',{name:'Appuis',exact:true}).click()
 await seek(27);await page.locator('canvas').screenshot({path:out+'/course-dos.png'})
 await page.getByLabel('Vitesse de lecture').selectOption('.25')
 const results=await page.evaluate(()=>{
  const lab=window.stpAnatomy,dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),distXZ=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),mm=d=>+(1000*d).toFixed(3)
  const result={clips:{},transfers:[]}
  for(const [label,duration] of lab.clips){
   const rec={Awidth:[Infinity,-Infinity],Ewidth:[Infinity,-Infinity],Fwidth:[Infinity,-Infinity],EhipMax:0,FEhipMax:0,FARigDifference:0}
   const ns=Math.round(duration*60)
   for(let j=0;j<=ns;j++){
    const t=j/ns*duration,{A,E,F}=lab.pose(label,t)
    for(const [id,p] of Object.entries({A,E,F})){
     const w=mm(p.FootL[0]-p.FootR[0]);rec[id+'width'][0]=Math.min(rec[id+'width'][0],w);rec[id+'width'][1]=Math.max(rec[id+'width'][1],w)
    }
    rec.EhipMax=Math.max(rec.EhipMax,mm(dist(A.Hips,E.Hips)))
    rec.FEhipMax=Math.max(rec.FEhipMax,mm(dist(E.Hips,F.Hips)))
    for(const k in A)rec.FARigDifference=Math.max(rec.FARigDifference,mm(dist(A[k],F[k])))
   }
   result.clips[label]=rec
  }
  for(const direction of [1,-1]){
   const port=direction===1?'L':'R', free=port==='L'?'R':'L'
   const first=lab.pose('Transfert de poids',0,false,direction).F
   const landed=lab.pose('Transfert de poids',.83,false,direction).F
   const end=lab.pose('Transfert de poids',1.45,false,direction).F
   const rec={direction,firstAnchorDriftMM:0,secondAnchorDriftMM:0,minimumShoeYMM:0,minSeparationMM:Infinity,freeLiftMM:0,loadingShiftMM:0,exitMM:mm(end.Hips[0]-first.Hips[0]),releaseTravelMM:mm(distXZ(first['Foot'+free],landed['Foot'+free])),maxSoleGapWhenAnchorMM:0,minimumSoleAtLandingMM:null,compressionMM:0,landingSpeedMPS:0,firstToeDriftMM:0,secondToeDriftMM:0}
   for(let i=0;i<=87;i++){
    const t=i/60,{F}=lab.pose('Transfert de poids',t,false,direction), shoe=lab.feet('F')
    if(!Number.isFinite(shoe[port].minY))throw Error('Missing sole geometry')
    if(t<=.83){rec.firstAnchorDriftMM=Math.max(rec.firstAnchorDriftMM,mm(dist(first['Foot'+port],F['Foot'+port])));rec.firstToeDriftMM=Math.max(rec.firstToeDriftMM,mm(dist(first['Toe'+port],F['Toe'+port])))}
    if(t>=.83){rec.secondAnchorDriftMM=Math.max(rec.secondAnchorDriftMM,mm(dist(landed['Foot'+free],F['Foot'+free])));rec.secondToeDriftMM=Math.max(rec.secondToeDriftMM,mm(dist(landed['Toe'+free],F['Toe'+free])))}
    rec.minimumShoeYMM=Math.min(rec.minimumShoeYMM,mm(shoe.L.minY),mm(shoe.R.minY))
    if(t<.78)rec.maxSoleGapWhenAnchorMM=Math.max(rec.maxSoleGapWhenAnchorMM,mm(shoe[port].minY))
    if(t<.82)rec.freeLiftMM=Math.max(rec.freeLiftMM,mm(shoe[free].minY))
    if(t<=.45){rec.loadingShiftMM=Math.max(rec.loadingShiftMM,mm(direction*(F.Hips[0]-first.Hips[0])));rec.compressionMM=Math.max(rec.compressionMM,mm(first.Hips[1]-F.Hips[1]))}
    rec.minSeparationMM=Math.min(rec.minSeparationMM,mm(F.FootL[0]-F.FootR[0]))
   }
   const h0=lab.pose('Transfert de poids',.82,false,direction).F.Hips[0]
   const h1=lab.pose('Transfert de poids',.84,false,direction).F.Hips[0]
   rec.landingSpeedMPS=+Math.abs((h1-h0)/.02).toFixed(3)
   rec.minimumSoleAtLandingMM=mm(lab.feet('F')[free].minY)
   result.transfers.push(rec)
  }
  return result
 })
 console.log(JSON.stringify(results,null,2))
 await writeFile(out+'/mesures.json',JSON.stringify(results,null,2))
 assert.ok(Math.abs((results.clips['Course LF1'].Awidth[0]-results.clips['Course LF1'].Ewidth[0])-50)<1)
 assert.equal(results.clips['Course LF1'].EhipMax,0)
 assert.equal(results.clips['Feinte droite-gauche'].FARigDifference,0)
 for(const x of results.transfers){
  assert.ok(x.firstAnchorDriftMM<=2&&x.secondAnchorDriftMM<=2&&x.firstToeDriftMM<=2&&x.secondToeDriftMM<=2,JSON.stringify(x))
  assert.ok(x.minimumShoeYMM>=-3&&x.maxSoleGapWhenAnchorMM<=4&&x.minimumSoleAtLandingMM<4,JSON.stringify(x))
  assert.ok(x.minSeparationMM>120&&x.freeLiftMM>40&&x.loadingShiftMM>70&&x.compressionMM>60&&x.landingSpeedMPS>.25&&x.direction*x.exitMM < -180,JSON.stringify(x))
 }
 assert.ok(Math.abs(results.transfers[0].exitMM+results.transfers[1].exitMM)<1)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
