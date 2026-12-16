import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('captures',{recursive:true})
const browser=await chromium.launch({proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined,executablePath:process.env.CHROMIUM || await binary.executablePath(),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const errors=[]
try{
const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,ignoreHTTPSErrors:!!process.env.TEST_PROXY})
p.on('pageerror',e=>{errors.push(e.message);console.log(String(e))})
p.on('response',r=>console.log(r.status(),r.url()))
p.on('requestfailed',r=>console.log(r.failure(),r.url()))
await p.goto(process.env.URL||'https://street-to-pro-city-v3.vercel.app/',{timeout:60000})
await p.tap('#quick',{timeout:45000})
await p.tap('#play',{timeout:45000})
await p.waitForSelector('[data-act=shoot]')
await p.tap('[data-act=shoot]')
await p.waitForTimeout(1000)
await p.screenshot({path:'captures/En-ligne.jpg',quality:94})
assert((await p.textContent('time'))!=='03:00')
await p.tap('#pause')
await p.tap('#play')
assert.deepEqual(errors,[])
console.log('Public OK')
}finally{await browser.close()}
