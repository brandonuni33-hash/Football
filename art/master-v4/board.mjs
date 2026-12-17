import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1540,height:1200}})
function card(id,label){
const f=id==='Source'?'Source.png':id+'.jpg'
return '<figure><img src="data:image/'+(id==='Source'?'png':'jpeg')+';base64,'+fs.readFileSync(f).toString('base64')+'"><figcaption>'+label+'</figcaption></figure>'
}
await p.setContent(`<style>body{background:#16181b;color:white;margin:32px;font:600 25px Arial}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:26px}b{font:italic 1000 44px Arial;letter-spacing:-2px}span{color:#d7ff70}section{display:flex;gap:6px;margin-bottom:12px}figure{position:relative;margin:0;flex:1}img{width:100%;display:block;aspect-ratio:4/5;object-fit:cover}figcaption{position:absolute;bottom:14px;left:14px;background:#131519e6;padding:8px 14px;border-radius:20px;font-size:20px}figure:last-child figcaption,section+section figure:nth-child(2) figcaption{color:#181b15;background:#d7ff70}</style><header><b>STREET TO PRO</b><span>ATELIER 　/　 PORTRAIT & COU　 04</span></header>
<section>${card('Source','Référence A01')+card('before/face','V3.1')+card('face','V4')}</section>
<section>${card('before/profil','V3.1 · Profil')+card('profil','V4 · Profil')+card('before/trois','V3.1 · Trois quarts')+card('trois','V4 · Trois quarts')}</section>`)
await p.screenshot({path:'STP-V4.jpg',quality:96,fullPage:true})
}finally{await b.close()}
