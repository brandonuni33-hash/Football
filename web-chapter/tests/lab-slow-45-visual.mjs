import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const remote=process.env.STP_URL
const server=remote?null:await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),...(remote&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,ignoreHTTPSErrors:true})
 const errors=[];page.on('pageerror',e=>errors.push(String(e)))
 const url=new URL(remote??(server.resolvedUrls.local[0]+'lab.html'))
 Object.entries({test:'',essai:'45',touche:'franche',crochet:'appui',roulement:'deux-appuis',vue:'feet'}).forEach(([k,v])=>url.searchParams.set(k,v))
 assert.equal((await page.goto(url.href)).status(),200)
 await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
 assert.equal(await page.locator('#contact-replay').inputValue(),'deux-pas-45')
 const stepTo=async n=>page.evaluate(n=>{
  const a=window.__lab
  while(a.replayState().tick<n) document.querySelector('#validation-frame').click()
  return {state:a.replayState(), contacts:a.snapshot().contacts.map(x=>[x.side,x.surface,x.time,x.exitDir]),shoe:a.shoeClearance(),support:a.continuityPose().appui}
 },n)
 for(const i of [25,38,47,51,55,61,73,125]){
  const x=await stepTo(i);console.log(i,JSON.stringify(x))
  if(process.env.STP_CAPTURE&&[38,47,51,55,61,73].includes(i))
   await page.screenshot({path:process.env.STP_CAPTURE+'-'+i+'.jpg',type:'jpeg'})
 }
 assert.equal((await stepTo(125)).state.ended,true)
 await page.locator('#contact-compare').click()
 await page.waitForURL(/roulement=libre/)
 assert.match(await page.locator('#validation-mode').textContent(),/Roulement libre/)
 await page.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
 const a=await stepTo(125); console.log('A',JSON.stringify(a))
 await page.locator('#validation-free').click()
 assert.equal(await page.evaluate(()=>window.__lab.replayState().id),undefined)
 assert.deepEqual(errors,[])
}finally{await browser.close();if(server)await new Promise(r=>server.httpServer.close(r))}
