import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const proxy=process.env.TEST_PROXY ? {server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined
const b=await chromium.launch({executablePath:await binary.executablePath(),proxy,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
 for(let base of ['a01','profil']){
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true})
 p.on('pageerror',console.error)
 await p.goto('https://stp-atelier-master-v21.vercel.app/?vue=visage&compare=1&'+base,{timeout:60000})
 await p.waitForFunction(()=>window.lab?.mode===2,undefined,{timeout:60000})
 await p.screenshot({path:base+'-compare.jpg'})
 console.log(base,await p.locator('#info').textContent())
 await p.close()
 }
}finally{await b.close()}
