import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import chrome from '@sparticuz/chromium'
const url=process.env.STP_ANATOMY_URL||'http://127.0.0.1:4215/anatomy/'
const out=process.env.STP_ANATOMY_OUT||'/tmp/anatomy-tests'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args.filter(x=>!x.startsWith('--use-angle')&&!x.startsWith('--use-gl')),'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:852,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const response=await page.goto(url);assert.equal(response.status(),200)
 await page.waitForFunction(()=>window.stpAnatomy||document.querySelector('#error').textContent)
 assert.equal(await page.locator('#error').textContent(),'')
 await page.getByRole('button',{name:'Pause',exact:true}).click()
 await page.getByRole('button',{name:'Image suivante'}).click();await page.waitForTimeout(70)
 assert.notEqual(await page.locator('#seek').inputValue(),'0')
 await page.getByLabel('Configuration gauche').selectOption('A')
 await page.getByLabel('Configuration droite').selectOption('C')
 await page.locator('#seek').evaluate(e=>{e.value=16;e.dispatchEvent(new Event('input'))})
 await page.locator('canvas').screenshot({path:out+'/profil-yanis-mannequin.png'})
 await page.getByLabel('Configuration gauche').selectOption('C')
 await page.getByLabel('Configuration droite').selectOption('D')
 await page.getByRole('button',{name:'Superposer',exact:true}).click()
 await page.getByRole('button',{name:'Pivots',exact:true}).click()
 await page.locator('canvas').screenshot({path:out+'/pivots-superposes.png'})
 const results=await page.evaluate(()=>{
  const lab=window.stpAnatomy,dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),round=d=>+(1000*d).toFixed(3)
  const v=(a,b)=>a.map((x,i)=>x-b[i])
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+x*b[i],0)/(Math.hypot(...a)*Math.hypot(...b)))))*180/Math.PI
  return lab.clips.map(([label,duration])=>{
   const n=Math.round(duration*60),record={label,ticks:n+1,ACmaxMM:0,DmaxMM:0,DIKmaxMM:0,kneeMaxA:0,kneeMaxD:0,kneeMaxDIK:0,ankleAheadA:0};
   for(let j=0;j<=n;j++){
    const t=j/n*duration,{A,B,C,D}=lab.pose(label,t),DIK=lab.pose(label,t,true).D
    for(const k in A)record.ACmaxMM=Math.max(record.ACmaxMM,round(dist(A[k],C[k])),round(dist(A[k],B[k])))
    for(const s of ['L','R']){
     const h='Thigh'+s,k='Shin'+s,a='Foot'+s
     record.DmaxMM=Math.max(record.DmaxMM,round(dist(A[a],D[a])))
     record.DIKmaxMM=Math.max(record.DIKmaxMM,round(dist(A[a],DIK[a])))
     for(const [f,key] of [[A,'kneeMaxA'],[D,'kneeMaxD'],[DIK,'kneeMaxDIK']])record[key]=Math.max(record[key],+(180-angle(v(f[h],f[k]),v(f[a],f[k]))).toFixed(2))
     record.ankleAheadA=Math.max(record.ankleAheadA,round(A[a][2]-A[h][2]))
    }
   }
   return record
  })
 })
 assert.equal(results.length,7)
 assert.ok(results.every(x=>x.ACmaxMM<=.05),JSON.stringify(results))
 assert.ok(results.some(x=>x.DmaxMM>10),JSON.stringify(results))
 assert.ok(results.every(x=>x.DIKmaxMM<=x.DmaxMM),JSON.stringify(results))
 for(const view of ['0','180','-42','-90'])await page.getByLabel('Caméra').selectOption(view)
 for(const name of ['Trajectoires','Maillage','Appuis','D · IK d’essai'])await page.getByRole('button',{name,exact:true}).click()
 await page.waitForTimeout(150)
 assert.deepEqual(errors,[])
 await writeFile(out+'/mesures-runtime.json',JSON.stringify(results,null,2))
 console.log(JSON.stringify(results,null,2))
}finally{await browser.close()}
