import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const [manifest,target]=process.argv.slice(2)
if(!manifest||!target)throw Error('Arguments : manifeste vérifié, destination')
const catalog=JSON.parse(await readFile(manifest,'utf8'))
const base='https://stp-atelier-master-v43.vercel.app/'
await mkdir(target,{recursive:true})
for(const x of catalog){
 if(x.file==='index.html'||x.file==='viewer.js')continue
 if(!/^[A-Za-z0-9._-]+$/.test(x.file))throw Error('Nom art invalide')
 const r=await fetch(base+x.file,{redirect:'error'})
 if(!r.ok)throw Error('Archive art temporairement inaccessible')
 const bytes=Buffer.from(await r.arrayBuffer())
 if(bytes.length!==x.size||createHash('sha1').update(bytes).digest('hex')!==x.sha)throw Error('Archive art non conforme : '+x.file)
 await writeFile(target+'/'+x.file,bytes)
}
