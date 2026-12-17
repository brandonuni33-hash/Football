import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1680,height:1580}})
function photo(name){return '<img src="data:image/jpeg;base64,'+fs.readFileSync(name+'.jpg').toString('base64')+'">'}
const cell=(id,desc,active=false)=>'<figure>'+photo(id)+'<figcaption class="'+(active?'now':'')+'">'+desc+'</figcaption></figure>'
await p.setContent(`<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:40px 42px;font-family:Arial,sans-serif;background:#191c1e;color:white}
header,footer{display:flex;justify-content:space-between;align-items:center}
header{height:60px;margin-bottom:32px}
h1{font-size:50px;letter-spacing:-2.7px;font-style:italic;line-height:1;margin:0;font-weight:1000}
header span,footer span{font:bold 20px monospace;letter-spacing:1.55px}
header b{color:#d4fc5e}main{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:498px 522px 294px;gap:6px}
figure{margin:0;position:relative;background:#e4e3e1;overflow:hidden}
img{display:block;width:100%;height:100%;object-fit:contain}
figure:nth-child(3),figure:nth-child(4){grid-row:span 2}
figure:nth-child(3) img,figure:nth-child(4) img{object-fit:cover;height:88%;width:100%;position:absolute;top:6%}
figure:nth-child(3) img,figure:nth-child(4) img{object-fit:contain;height:100%;width:140%;left:-20%;top:0}
figure:nth-child(n+7) img{object-fit:cover;object-position:center 39%}
figure:nth-child(7) img,figure:nth-child(8) img{object-position:center 45%}
figcaption{position:absolute;bottom:15px;left:15px;color:white;background:#191c1e;font:700 16px Arial;letter-spacing:.3px;padding:8px 14px;border-radius:22px}
.now{background:#d4fc5e;color:#191c1e}
footer{height:83px}footer b{font-size:21px;color:#d4fc5e}
figure:nth-child(n+9) img{object-fit:contain}</style><header><h1>STREET TO PRO</h1><span>MODÈLE DE RÉFÉRENCE &nbsp; / &nbsp; V2 &nbsp; → &nbsp; <b>V2.1</b></span></header>
<main>${cell('before/face','V2 · Visage')}${cell('face','V2.1 · Visage',true)}${cell('before/avant','V2 · Silhouette')}${cell('avant','V2.1 · Silhouette',true)}${cell('before/profil','V2 · Profil')}${cell('profil','V2.1 · Profil',true)}${cell('before/nuque','V2 · Nuque')}${cell('nuque','V2.1 · Nuque',true)}${cell('before/main2','V2 · Mains')}${cell('main2','V2.1 · Mains',true)}</main>
<footer><span>CAPTURES 3D &nbsp; / &nbsp; PROJECTION ORTHOGRAPHIQUE &nbsp; / &nbsp; 1,77 M</span><b>190 466 → 196 210 triangles</b></footer>`)
await p.screenshot({path:'STP-21-revue.jpg',quality:96})
}finally{await b.close()}
