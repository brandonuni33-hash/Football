import {preview} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('captures',{recursive:true})
const server=await preview({preview:{port:0,host:'127.0.0.1'}})
const b=await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',e=>errors.push(e.message))
await p.goto(server.resolvedUrls.local[0])
await p.waitForSelector('#quick')
await p.evaluate(()=>document.fonts.ready)
await p.screenshot({path:'captures/Titre.jpg',quality:94})
await p.click('#quick')
await p.click('#play')
await p.waitForSelector('.stp-keys')
await p.waitForTimeout(1000)
await p.screenshot({path:'captures/Clavier.jpg',quality:94})
await p.setViewportSize({width:720,height:405})
for(let i=1;i<=3;i++){
 await p.waitForFunction(i=>document.querySelector('#score strong')?.textContent.endsWith(String(i)),i,{timeout:150000})
 console.log(await p.textContent('#score'))
 if(i===2)await p.screenshot({path:'captures/But.jpg',quality:94})
}
await p.waitForSelector('.end')
console.log(await p.innerText('.end h2'))
assert.match(await p.innerText('.end h2'),/0 — 3/)
assert.deepEqual(errors,[])
console.log('Real-time production game OK')
}finally{await b.close();server.httpServer.close()}

