import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const remote=process.env.STP_URL
const server=remote?null:await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const browser=await chromium.launch({executablePath:await binary.executablePath(),...(remote&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({...devices['iPhone 13 landscape'],deviceScaleFactor:1,ignoreHTTPSErrors:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.name))
 const u=new URL(remote??(server.resolvedUrls.local[0]+'lab.html'))
 const chosen=process.env.STP_VISUAL??'candidat'
 const options={essai:'45',vue:'feet',roulement:'deux-appuis',touche:'franche',crochet:'appui','appui-visuel':'foulee',intention:'complet',couloir:chosen}
 if(!remote){options.test='';await p.addInitScript(()=>window.requestAnimationFrame=()=>1)}
 for(const [k,v] of Object.entries(options))u.searchParams.set(k,v)
 const r=await p.goto(u.href,{waitUntil:'domcontentloaded',timeout:45000})
 assert.equal(r.status(),200)
 assert.equal(new URL(p.url()).host,u.host)
 const end=()=>p.locator('#contact-run').filter({hasText:'Fin · 125'}).waitFor({timeout:30000})
 const capture=async(tag)=>{
  await p.waitForFunction(()=>window.__lab?.pose()?.astra,null,{polling:100})
  if(process.env.STP_CAPTURE)await mkdir(process.env.STP_CAPTURE,{recursive:true})
  const frames=[]
  for(let n=4;n<=125;n+=4){
   const f=await p.evaluate(n=>{
    const a=window.__lab
    while(a.replayState().tick<n)document.querySelector('#validation-frame').click()
    const s=a.snapshot()
    return {image:document.querySelector('canvas').toDataURL('image/jpeg',.88).split(',')[1],p:s.plan,hits:s.contacts.length,time:s.time}
   },n)
   if(process.env.STP_CAPTURE&&f.image)await writeFile(process.env.STP_CAPTURE+'/'+tag+'-'+String(n).padStart(3,'0')+'.jpg',Buffer.from(f.image,'base64'))
   frames.push({n,planned:!!f.p,hits:f.hits})
  }
  console.log(tag,JSON.stringify(frames))
 }
 if(remote)await end();else await capture('B')
 assert.match(await p.locator('#validation-mode').textContent(),/B · Poussée et appuis/)
 await p.locator('#contact-compare').click({timeout:10000});await p.waitForURL(/couloir=avant/,{timeout:35000})
 if(remote)await end();else await capture('A')
 assert.match(await p.locator('#validation-mode').textContent(),/A · Version précédente/)
 assert.equal(new URL(p.url()).searchParams.get('appui-visuel'),'foulee')
 await p.locator('#validation-free').click()
 assert.match(await p.locator('#contact-run').textContent(),/Jeu libre/)
 assert.deepEqual(errors,[])
 console.log('Replays A et B et jeu libre vérifiés.')
}catch(e){console.error(String(e).replace(/https?:[^\s]+/g,'[URL masquée]'));process.exitCode=1}
finally{await browser.close();if(server)await new Promise(r=>server.httpServer.close(r))}
