import {chromium} from '../../web-chapter/node_modules/playwright/index.mjs'
import binary from '../../web-chapter/node_modules/@sparticuz/chromium/build/esm/index.js'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:1440,height:1010}})
function photo(name){return '<img src="data:image/jpeg;base64,'+fs.readFileSync(name+'.jpg').toString('base64')+'">'}
await p.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#181b1e;color:white;font:18px monospace}header,footer{display:flex;align-items:center;justify-content:space-between;padding:0 40px;height:88px}b{font:italic 1000 37px Arial;letter-spacing:-1px}strong{color:#d2f85c;letter-spacing:2px}main{display:grid;grid-template-columns:545px 1fr 1fr;grid-template-rows:415px 415px;gap:4px}figure{position:relative;margin:0;overflow:hidden}figure:first-child{grid-row:span 2}img{width:100%;height:100%;object-fit:contain;background:#e4e3e1;object-position:center 45%}figure:first-child img{width:100%;height:100%;object-fit:contain;background:#e4e3e1}small{position:absolute;top:17px;left:15px;font:bold 15px monospace;color:#202225;background:#ffffffbb;border-radius:22px;padding:5px 10px}footer{height:88px;letter-spacing:1px}</style>
<header><b>STREET TO PRO</b><strong>MASTER CHARACTER   /   A.01</strong></header>
<main>${['avant','face','trois','profil','argile'].map((n,i)=>'<figure>'+photo(n)+'<small>0'+(i+1)+'</small></figure>').join('')}</main><footer><span>BLENDER   /   WEBGL     ·     1,77 M</span><strong>REVUE DE MODÉLISATION</strong></footer>`)
await p.screenshot({path:'STP-A01.jpg',quality:94})
}finally{await b.close()}
