import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const page=await b.newPage({viewport:{width:864,height:964}})
await page.goto('http://127.0.0.1:8137/?clean');await page.waitForFunction(()=>window.lab)
fs.mkdirSync('frames',{recursive:true})
const shots=[['IDENTITÉ',1,-.38,.66,0,0,72],['SILHOUETTE',0,.23,Math.PI*2+.23,.045,0,144],['MAILLAGE',1,.42,.18,0,2,24],['VOLUMES',1,.18,-.34,0,1,36],['MAIN',2,.18,1.71,.12,0,42],['CRAMPONS',3,-.6,.6,.35,0,48],['PORTRAIT',1,-.7,0,0,0,66]]
let n=0
for(let [label,i,a,b,e,m,count] of shots){
 for(let f=0;f<count;f++){
 const t=f/(count-1),k=t-.62*Math.sin(2*Math.PI*t)/(2*Math.PI)
 const jpg=await page.evaluate(([i,a,e,m,label,n,scale])=>{
  lab.style(m);lab.frame(i,a,e,scale)
  const c=document.createElement('canvas');c.width=864;c.height=1080
  let g=c.getContext('2d')
  g.fillStyle='#17191b';g.fillRect(0,0,c.width,c.height)
  g.drawImage(document.querySelector('canvas'),0,58)
  g.font='italic 1000 26px Arial';g.fillStyle='white';g.fillText('STREET TO PRO',26,38)
  g.textAlign='right';g.font='600 17px monospace';g.fillStyle='#d3fa5c';g.fillText('CHARACTER LAB   /   A.01',837,36)
  g.fillStyle='white';g.textAlign='left';g.fillText(label,26,1059)
  g.fillStyle='#484a4b';g.fillRect(248,1051,371,3)
  g.fillStyle='#d3fa5c';g.fillRect(248,1051,371*(n+1)/432,3)
  g.textAlign='right';g.fillStyle='#eee';g.fillText('MODÈLE 3D  /  1,77 M',837,1059)
  return c.toDataURL('image/jpeg',.965)
 },[i,a+(b-a)*k,e,m,label,n,i===1?1.1-.12*k:1.04])
 fs.writeFileSync('frames/'+String(n++).padStart(4,'0')+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
 }
 console.log(n,label)
}
}finally{await b.close()}
