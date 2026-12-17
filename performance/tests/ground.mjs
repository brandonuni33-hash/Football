/** Bake native master clips at 30 Hz, keeping all original buffers and materials. */
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { readFileSync, writeFileSync } from 'node:fs'

import { bindMaster } from '../retarget.js'
import { clips, events, jumpPose } from '../clips.js'
import { capabilities, preset } from '../engine.js'
function glb(f) {
  const b = readFileSync(f),
    end = 20 + b.readUInt32LE(12),
    doc = JSON.parse(b.subarray(20, end)),
    bin = b.subarray(end + 8)
  const pack = (doc, buffer) => {
    let js = Buffer.from(JSON.stringify(doc))
    js = Buffer.concat([js, Buffer.alloc(-js.length & 3, 32)])
    const header = Buffer.alloc(20),
      chunk = Buffer.alloc(8)
    ;[0x46546c67, 2, 28 + js.length + buffer.length, js.length, 0x4e4f534a].forEach((v, i) =>
      header.writeUInt32LE(v, 4 * i),
    )
    chunk.writeUInt32LE(buffer.length)
    chunk.writeUInt32LE(0x004e4942, 4)
    return Buffer.concat([header, js, chunk, buffer])
  }
  const copy = structuredClone(doc)
  copy.materials = copy.materials.map(() => ({}))
  delete copy.textures
  delete copy.images
  const data = pack(copy, bin)
  return {
    doc,
    bin,
    pack,
    load: new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), ''),
  }
}
const { scene, animations } = await glb('assets/STP-Animations-V1.glb').load
const shoes = []
scene.traverse((o) => {
  if (o.isSkinnedMesh && /^(2[4-8])/.test(o.name)) shoes.push(o)
})
const mix = new T.AnimationMixer(scene),
  pos = new T.Vector3(),
  out = {}
console.log(shoes.map((o) => o.name))
for (const clip of animations.slice(1)) {
  const action = mix.clipAction(clip).play()
  let lo = 1,
    hi = -1,
    under = 0
  for (let j = 0; j < 20; j++) {
    mix.setTime((clip.duration * j) / 20)
    scene.updateMatrixWorld(true)
    let min = 2
    for (const o of shoes) {
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        o.getVertexPosition(i, pos).applyMatrix4(o.matrixWorld)
        if (!Number.isFinite(pos.y)) throw Error('NaN')
        min = Math.min(min, pos.y)
      }
    }
    if (min < -0.02) under++
    lo = Math.min(lo, min)
    hi = Math.max(hi, min)
  }
  out[clip.name] = [Math.round(lo * 1000), Math.round(hi * 1000), under]
  action.stop()
}
console.log(out)
writeFileSync('tests/ground.json', JSON.stringify(out, null, 2))
if (!shoes.length || Object.values(out).some(([mm]) => mm < -10)) throw Error('Floor regression')
