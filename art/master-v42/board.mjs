import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1800,height:1200}})
function card(id,crop=false){
return ['../master-v41/',''].map((d,i)=>'<figure class="'+(crop?'crop':'')+'"><img src="data:image/jpeg;base64,'+fs.readFileSync(d+id+'.jpg').toString('base64')+'"><figcaption>V4.'+(i+1)+'</figcaption></figure>').join('')
}
await p.setContent(`<style>body{background:#16181b;color:white;margin:32px;font:600 24px Arial}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:26px}b{font:italic 1000 48px Arial;letter-spacing:-2px}span{color:#d7ff70}section{display:flex;gap:6px;margin-bottom:12px}figure{position:relative;margin:0;flex:1;overflow:hidden}img{width:100%;display:block;aspect-ratio:4/5;object-fit:cover}figcaption{position:absolute;top:15px;left:15px;background:#131519e6;padding:8px 14px;border-radius:20px;font-size:20px}figure:nth-child(even) figcaption{color:#181b15;background:#d7ff70}figure:nth-child(2){margin-right:12px}figure.crop img{transform:scale(1.95);transform-origin:50% 77%}</style><header><b>STREET TO PRO</b><span>MODÈLE 3D　 /　 ÉTUDE DES VOLUMES　 04.2</span></header>
<section>${card('profil')+card('face')}</section>
<section>${card('avant')+card('avant',true)}</section>`)
await p.screenshot({path:'STP-V42.jpg',quality:96,fullPage:true})
}finally{await b.close()}
