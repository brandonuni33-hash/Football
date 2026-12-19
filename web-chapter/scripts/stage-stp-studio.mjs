/** Assemble existing Astra studio + Vite build without mounting two worlds. */
import {mkdir,readFile,writeFile,copyFile,readdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
const [builtAstra,art,artManifest]=process.argv.slice(2)
if(!builtAstra||!art||!artManifest)throw Error('Usage: npm run build && node scripts/stage-stp-studio.mjs <Astra --web dir> <Character assets dir> <pinned art manifest>')
const dist='dist',main=join(dist,'studio'),character=join(dist,'studio-character')
await mkdir(main,{recursive:true})
const tag=(await readFile(join(dist,'studio-bridge.html'),'utf8')).match(/<script type="module"[^>]*><\/script>|<link rel="(?:modulepreload|stylesheet)"[^>]*>/g)?.join('\n')
if(!tag?.includes('studio-bridge'))throw Error('Pont Vite non compilé')
const original=await readFile(join(builtAstra,'index.html'),'utf8')
if(!original.includes('<script src="./terrain.js"></script>'))throw Error('Démarrage Astra non reconnu')
const newHtml=original.replace('<body','<body data-stp-studio="performance"').replace('<script src="./terrain.js"></script>',tag+'<script type="module" src="./start-studio.js"></script>')
await writeFile(join(main,'index.html'),newHtml)
const master=await readFile(join(builtAstra,'stpMaster.glb'))
const parts=[]
for(let i=0;i<master.length;i+=2900000){
 const f='stpMaster-'+parts.length+'.part'
 await writeFile(join(main,f),master.subarray(i,i+2900000));parts.push(f)
}
const digest=createHash('sha256').update(master).digest('hex')
const boot='const paths='+JSON.stringify(parts)+';const expected='+JSON.stringify(digest)+';\n'+[
 'try{',
 "const chunks=await Promise.all(paths.map(async name=>{const r=await fetch('./'+name);if(!r.ok)throw Error('Ressource studio indisponible');return r.arrayBuffer()}));",
 "const glb=new Blob(chunks,{type:'model/gltf-binary'});",
 "const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await glb.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');",
 "if(hash!==expected)throw Error('Ressource studio incomplète');",
 "window.stpMaster=URL.createObjectURL(glb);",
 "const app=document.createElement('script');app.src='./terrain.js';document.body.appendChild(app);",
 "}catch(e){window.stpStartup?.fail(e.message);console.error(e)}"
].join('\n')
await writeFile(join(main,'start-studio.js'),boot)
for(const file of ['init.js','terrain.js','stpCast.glb'])await copyFile(join(builtAstra,file),join(main,file))
const assets=JSON.parse(await readFile(artManifest,'utf8'))
for(const f of assets){
 if(f.file==='index.html'||f.file==='viewer.js')continue
 if(!/^[A-Za-z0-9._-]+$/.test(f.file))throw Error('Nom art inattendu')
 const data=await readFile(join(art,f.file))
 if(data.length!==f.size||createHash('sha1').update(data).digest('hex')!==f.sha)throw Error('Manifeste art incompatible: '+f.file)
 await writeFile(join(character,f.file),data)
}
await copyFile(join(dist,'index.html'),join(dist,'chapter.html'))
await writeFile(join(dist,'index.html'),'<!doctype html><html lang="fr"><meta charset="utf-8"><title>STP Studio</title><body><a href="/studio/">Ouvrir STP Studio</a><script>location.replace("/studio/"+location.search)</script></body></html>')
await rm(join(dist,'studio-bridge.html'))
console.log('STP Studio staged',await readdir(main),await readdir(character))
