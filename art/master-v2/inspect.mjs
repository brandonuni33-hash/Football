import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
fs.mkdirSync("a01",{recursive:true})
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const page=await b.newPage({viewport:{width:880,height:1120}})
page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.goto('http://127.0.0.1:8137/?clean');await page.waitForFunction(()=>window.lab)
for(let mode of [0,1]){
await page.evaluate(async i=>{await lab.version(i);lab.projection(true)},mode)
console.log(await page.evaluate(()=>lab.tris))
for(let [n,i,a,e=0,s=1,m=0] of [['face',1,0],['menton',1,.26,-.77,1.05],['gorge',1,0,-.35],['droit',1,1.18,-.21],['oreille',1,2.1],['haut',1,.25,.6],['cols',1,0,-.09,1.40],['trois',1,.76],['profil',1,1.57],['avant',0,0],['arriere',0,Math.PI],['trois-pied',0,.785],['cheveux',4,.26,.38],['corps',0,Math.PI/2],['main',2,.4],['paume',2,-.68],['doigts',2,1.58],['chaussures',3,.38,.35],['argile',1,.46,0,1,1],['fil',1,.36,0,1,2]]){
 const jpg=await page.evaluate(([i,a,e,s,m])=>{lab.style(m);lab.frame(i,a,e,s);return lab.draw()},[i,a,e,s,m])
 fs.writeFileSync((mode?'':'a01/')+n+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
}
}}finally{await b.close()}
