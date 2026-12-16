import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {createServer,preview} from 'vite'
import {chromium,webkit} from 'playwright'
import binary from '@sparticuz/chromium'
const prod=!!process.env.PROD
const server=prod?await preview({preview:{port:0,host:'127.0.0.1'}}):await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
if(!prod)await server.listen()
mkdirSync('captures',{recursive:true})
const b=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
p.on('pageerror',e=>{errors.push(e.message);console.log(String(e))})
p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.log(e.text())}})
p.setDefaultTimeout(25000)
await p.goto(server.resolvedUrls.local[0])
const snap=async n=>{if(process.env.WEBKIT)n='WK-'+n;await p.waitForTimeout(500);await p.screenshot({path:'captures/'+n+'.jpg',quality:94});console.log(n,await p.locator('main').evaluate(el=>[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]))}
await p.waitForSelector('#start')
await snap('Accueil')
await p.tap('#start');await p.fill('[name=first]','Malik');await p.fill('[name=last]','Dia')
await p.tap('.cta')
await p.selectOption('[name=hair]',{label:'Waves'});await p.tap('[data-skin="2"]')
await snap('Joueur')
await p.tap('.cta');await p.selectOption('[name=foot]',{label:'Gauche'});for(let i=0;i<3;i++)await p.tap('.cta')
await snap('Souvenir')
for(let i=0;i<5;i++)await p.locator('.choice').first().tap()
await p.setViewportSize({width:844,height:390})
for(let i=0;i<24;i++){
 if(i===0||i===12)await snap(i?'Rencontre':'Appartement')
 assert.ok((await p.textContent('.dialogue p')).length>1)
 await p.tap('#next')
}
await p.waitForSelector('#join');await snap('Quartier');await p.tap('#join');await p.waitForSelector('#play');await snap('Avant-match')
await p.tap('#play')
await p.waitForSelector('#move-joystick')
if(!prod){
 await p.waitForFunction(()=>window.__match.owner===0)
 await p.tap('[data-act=pass]')
 await p.waitForFunction(()=>window.__match.stats.passes>0)
}
await snap('City')
await p.tap('#pause');await p.tap('#quality');await p.tap('#play')
await p.setViewportSize({width:390,height:844});await snap('Portrait')
await p.setViewportSize({width:844,height:390})
if(!prod){
 const report=await p.evaluate(()=>{
 const m=window.__match,history=[]
 for(let i=0;!m.finished&&i<12000;i++){
 m.step(1/60,{x:0,z:0})
 for(const e of m.events)if(e.type==='goal')history.push([...m.score])
 }
 return {history,score:m.score,stats:m.stats,elapsed:m.elapsed,finished:m.finished}
 })
 console.log(report)
 assert(report.finished)
 await p.waitForSelector('.end')
 assert((await p.innerText('.end h2')).includes(report.score.join(' — ')))
 await snap('Fin')
 await p.tap('#again');await p.waitForSelector('#play');await p.tap('#play')
 assert.deepEqual(await p.evaluate(()=>window.__match.score),[0,0])
}
await p.tap('#pause');await p.tap('#quit')
await p.tap('#quick');await p.waitForSelector('#play');await p.tap('#play')
if(!prod)await p.waitForFunction(()=>window.__match.owner===0)
const x=prod?0:await p.evaluate(()=>window.__match.players[0].x)
await p.keyboard.down('ArrowRight')
if(!prod)await p.waitForFunction(start=>window.__match.players[0].x>start+.25,x)
else await p.waitForTimeout(900)
await p.keyboard.press('k')
await p.keyboard.up('ArrowRight')
if(!prod)await p.waitForFunction(()=>window.__match.stats.shots===1)
else await p.waitForTimeout(600)
if(!prod){const result=await p.evaluate(()=>window.__match.stats);console.log('keyboard',result);assert(result.shots)}
assert.deepEqual(errors,[])
console.log('OK',prod?'production':'dev')
}finally{await b.close();if(prod)server.httpServer.close();else await server.close()}

