import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
fs.mkdirSync("before",{recursive:true})
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const page=await b.newPage({viewport:{width:800,height:1000}})
page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.goto('http://127.0.0.1:8430/?clean');await page.waitForFunction(()=>window.lab)
for(let mode of (process.env.FAST?[1]:[0,1])){
await page.evaluate(async i=>{await lab.version(i);lab.projection(true)},mode)
console.log(await page.evaluate(()=>lab.tris))
for(let [n,i,a,e=0,s=1,m=0] of [['yeux',8,0],['coude',7,0],['brasDos',7,2.7],['bras',7,1.3],['craneface',1,0,0,1,1],['craneprofil',1,1.57,0,1,1],['cranedos',1,3.14,0,1,1],['face',1,0],['gauche',1,-1.57],['troisG',1,-.75],['trois',1,.75],['profil',1,1.57],['nuque',1,2.38],['dos',1,3.14],['menton',1,.36,-.75],['argile',1,1.26,0,1,1],['main',2,-.55],['main2',2,1.22],['main3',2,-1.42],['torse',5,0],['epaule',5,.73],['lateral',0,1.57],['avant',0,0],['arriere',0,3.14159],['oreille',1,1.68,.04,.62]]){
 if(process.env.FAST&&!['face','profil','trois','yeux','coude','main2','brasDos','bras','avant'].includes(n))continue
 const jpg=await page.evaluate(([i,a,e,s,m,n])=>{lab.hair(!n.startsWith('crane'));lab.style(m);lab.frame(i,a,e,s);return lab.draw()},[i,a,e,s,m,n])
 fs.writeFileSync((mode?'': 'before/')+n+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
}
}}finally{await b.close()}
