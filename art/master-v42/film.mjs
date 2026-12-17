import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
 const p=await b.newPage({viewport:{width:960,height:1080}})
 await p.goto('http://127.0.0.1:8420/?clean')
 await p.waitForFunction(()=>window.lab)
 await p.evaluate(()=>lab.projection(true))
 fs.mkdirSync('frames',{recursive:true})
 let n=0
 const shots=[['PORTRAIT',1,-.38,1.66,0,96,1.04,.99],['NUQUE',1,1.79,3.54,.02,66,1.07,1.06],['SILHOUETTE',0,-.52,Math.PI*2-.52,.03,210,1.02,1.02],['APPUIS',6,-.65,.72,.10,60,1.13,1],['BRAS ET MAINS',7,.07,1.04,.04,66,1.02,1.04],['VISAGE',1,.67,0,0,60,1.03,1]]
 for(const [title,i,start,end,e,count,s0,s1] of shots){
 for(let f=0;f<count;f++){
  const t=f/(count-1),k=t-.58*Math.sin(Math.PI*2*t)/(2*Math.PI)
  const frame=await p.evaluate(([i,a,e,s,title,n,total])=>{
   lab.frame(i,a,e,s)
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=1200
   const c=canvas.getContext('2d')
   c.fillStyle='#15171a';c.fillRect(0,0,960,1200);c.drawImage(document.querySelector('canvas'),0,60)
   c.font='italic 1000 29px Arial';c.fillStyle='#fff';c.fillText('STREET TO PRO',30,41)
   c.textAlign='right';c.font='bold 20px Arial';c.fillStyle='#d3fa5c';c.fillText('ATELIER  04.2',930,39)
   c.textAlign='left';c.fillStyle='#fff';c.fillText(title,30,1178)
   c.fillStyle='#44474a';c.fillRect(250,1169,380,3)
   c.fillStyle='#d3fa5c';c.fillRect(250,1169,380*(n+1)/total,3)
   c.textAlign='right';c.fillStyle='#eee';c.fillText('REVUE DU MODÈLE 3D',930,1178)
   return canvas.toDataURL('image/jpeg',.965)
  },[i,start+(end-start)*k,e,s0+(s1-s0)*k,title,n,shots.reduce((a,x)=>a+x[5],0)])
  fs.writeFileSync('frames/'+String(n++).padStart(4,'0')+'.jpg',Buffer.from(frame.split(',')[1],'base64'))
 }
 console.log(n,title)
 }
}finally{await b.close()}
