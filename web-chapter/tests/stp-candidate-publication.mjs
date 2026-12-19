import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {candidateOrigin,engineContract,mergePublished,parseRegistry} from '../src/stp-engine/registry.ts'
const live=process.env.STP_LIVE
const server=live?null:await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=live?new URL(live):new URL(server.resolvedUrls.local[0])
const link=path=>{const dest=new URL(path,base);for(const [k,v] of base.searchParams)dest.searchParams.set(k,v);return dest.href}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const pub='stp-registry/published.json'
const local=parseRegistry(JSON.parse(read('public/stp-registry/candidate.json','utf8')),'candidate')
const fixture=read('public/'+local.packs.find(p=>p.id==='trot-06').file)
const id=live?'course-locomotion-06':'publication-test'
const asset={...local.packs.find(p=>p.id==='trot-06'),id,name:'Candidat contrôle',version:'06.1',file:'stp-registry/packs/'+id+'--06.1.json',sha256:createHash('sha256').update(fixture).digest('hex')}
const manifest={format:1,engine:engineContract,channel:'candidate',defaultPack:id,packs:[asset]}
assert.throws(()=>mergePublished(local,{...manifest,packs:[{...asset,file:'../stable.json'}]}))
assert.throws(()=>mergePublished(local,{...manifest,packs:[asset,asset]}))
try{
 const ctx=await browser.newContext({...devices['iPhone 13 landscape'],deviceScaleFactor:1})
 const p=await ctx.newPage()
 const urls=[]
 p.on('request',req=>urls.push(req.url()))
 const raw=candidateOrigin+'**'
 let state='absent'
 if(!live)await p.route(raw,r=>{
  if(state==='absent')return r.fulfill({status:404,headers:{'access-control-allow-origin':'*'}})
  const manifestRequest=r.request().url().endsWith(pub)
  return r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:manifestRequest?JSON.stringify(manifest):state==='corrupt'?'{"invalid":true}':fixture})
 })
 if(!live){
  await p.goto(link('/studio/?canal=candidate'))
  await p.waitForFunction(()=>document.querySelector('select[aria-label="Animation jeu"]')?.value==='trot-06')
  state='released'
  await p.reload()
 }else await p.goto(link('/studio/?canal=candidate'))
 await p.waitForFunction(id=>document.querySelector('select[aria-label="Animation jeu"]')?.value===id,id)
 await p.getByRole('link',{name:'Duel 1v1'}).click()
 await p.waitForFunction(id=>document.querySelector('#lab-world')?.dataset.stpPack===id,id)
 assert.equal(await p.locator('#lab-world').getAttribute('data-stp-channel'),'candidate')
 assert.equal(await p.locator('.stp-technical').count(),1)
 assert(urls.some(x=>x.startsWith(candidateOrigin)&&x.endsWith('/'+id+'--06.1.json')))
 if(!live){
  state='corrupt';await p.reload()
  await p.waitForFunction(()=>document.querySelector('#lab-world')?.dataset.stpRejected)
 }
 urls.length=0
 await p.goto(link('/lab.html?stp=1&canal=stable&joueur=yanis-studio-05&pack=course-05'))
 await p.waitForFunction(()=>document.querySelector('#lab-world')?.dataset.stpPack==='course-05')
 assert(!urls.some(x=>x.startsWith(candidateOrigin)))
 console.log(JSON.stringify({deployment:live?'online':'local',published:id,loadedInDuel:true,stablePack:'course-05',stableRemoteRequests:0,corruptRefused:!live}))
}finally{await browser.close();if(server)await new Promise(r=>server.httpServer.close(r))}
