import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const bundle = await build({
  entryPoints: ['lab.js'],
  bundle: true,
  format: 'iife',
  target: 'safari16',
  minify: true,
  write: false,
  legalComments: 'inline',
})
const files = { stpCast: 'game/public/actors/joueurs.glb', stpMaster: 'assets/STP-Runtime-V1.glb' }
const notices = ['three', 'rapier'].map((name) => name + '\n' + read('licenses/' + name + '.txt', 'utf8')).join('\n')
const page = read('lab.html', 'utf8').replace(/<\/body>\s*<\/html>\s*$/i, '') + '<!--' + notices + '-->'
const startup = read('startup.js','utf8')
const js = bundle.outputFiles[0].text
const end = '</body></html>'
if (process.argv[2] === '--web') {
  const dir = process.argv[3] || 'dist'
  mkdirSync(dir, {recursive:true})
  const boot = Object.entries(files).map(([name, path])=>{
    copyFileSync(path,join(dir,name+'.glb'))
    return 'window.'+name+'="./'+name+'.glb";'
  }).join('\n')
  write(join(dir,'init.js'),startup+'\n'+boot)
  write(join(dir,'terrain.js'),js)
  write(join(dir,'index.html'),page+'<script src="./init.js"></script><script src="./terrain.js"></script>'+end)
  if(process.argv.includes('--rig')) await (await import('./humanoid/bundle.mjs')).addRig(dir)
} else {
  const boot = Object.entries(files).map(([name,path])=>'window.'+name+'="data:model/gltf-binary;base64,'+read(path).toString('base64')+'";').join('\n')
  write(process.argv[2] || 'STP-Lab-V1.html',page+'<script>'+startup+'</script><script>'+boot+js.replaceAll(/<\/script/gi,'<\\/script')+'</script>'+end)
}
