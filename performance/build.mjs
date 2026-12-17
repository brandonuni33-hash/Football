import { build } from 'esbuild'
import { readFileSync as read, writeFileSync as write } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const bundle = await build({
  entryPoints: ['lab.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'inline',
})
const glb = (f) => 'data:model/gltf-binary;base64,' + read(f).toString('base64')
const boot =
  'window.stpCast="' +
  glb('game/public/actors/joueurs.glb') +
  '";window.stpMaster="' +
  glb('assets/STP-Runtime-V1.glb') +
  '";'
const notices = ['three', 'rapier']
  .map((name) => name + '\n' + read('licenses/' + name + '.txt', 'utf8'))
  .join('\n')
write(
  process.argv[2] || 'STP-Lab-V1.html',
  read('lab.html', 'utf8') +
    '<!--' +
    notices +
    '--><script>' +
    boot +
    bundle.outputFiles[0].text.replaceAll(/<\/script/gi, '<\\/script') +
    '</script></body></html>',
)
