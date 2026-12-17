/** Bake native master clips at 60 Hz, keeping all original buffers and materials. */
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { makeMotion } from '../game/src/motion.ts'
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
const { doc, bin, pack, load } = glb('assets/STP-Runtime-V1.glb')
const cast = await glb('game/public/actors/joueurs.glb').load,
  master = await load
const buffers = [bin]
let offset = bin.length
function accessor(arr, n) {
  const b = Buffer.from(new Float32Array(arr).buffer)
  const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: b.length }) - 1
  buffers.push(b)
  offset += b.length
  return (
    doc.accessors.push({
      bufferView,
      componentType: 5126,
      count: arr.length / n,
      type: n === 1 ? 'SCALAR' : n === 3 ? 'VEC3' : 'VEC4',
      ...(n === 1 ? { min: [0], max: [arr.at(-1)] } : {}),
    }) - 1
  )
}
const root = new T.Group()
root.add(cast.scene)
const bind = bindMaster({ root }, master.scene)
const joints = doc.skins[0].joints.map((node) => ({
  node,
  b: master.scene.getObjectByName(doc.nodes[node].name.replaceAll('.', '')),
}))
const cap = capabilities(preset()),
  base = cast.scene.getObjectByName('hips').position.clone()
doc.animations[0].name = 'STP_Original_Review'
for (const [name, [v]] of Object.entries(clips)) {
  const original = cast.animations.find((c) => c.name === name)
  const cycle = {
    walk: 1.28,
    jog: 1.84,
    run: 2.48,
    sprint: 3.04,
    accelerate: 2.18,
    dribble: 2.1,
    strafeLeft: 1.03,
    strafeRight: 1.03,
    backpedal: 1.38,
  }[name]
  const count = Math.ceil(60 * (cycle ? cycle / v : (events[name]?.[0] ?? original?.duration ?? 1)))
  const motion = makeMotion(cast.scene, root, cast.animations, 0),
    tracks = joints.map(({ node, b }) => ({ node, b, path: 'rotation', samples: [] }))
  const hip = joints.find(({ b }) => b.name === 'Hips')
  tracks.push({ ...hip, path: 'translation', samples: [] })
  const side = name.startsWith('strafe'),
    sign = name === 'strafeRight' || name === 'backpedal' ? -1 : 1
  const player = {
    fx: 0,
    fz: 1,
    vx: side ? v * sign : 0,
    vz: side ? 0 : v * sign,
    cap,
    contactTime: cap.prep + (name === 'shoot' ? 0.025 : 0),
  }
  const times = []
  for (let i = 0; i <= count; i++) {
    const t = i / 60
    times.push(t)
    motion.update(i ? 1 / 60 : 0, v, name, 0, t, {
      player,
      snap: i === 0,
      quality: 1,
      inPlace: true,
      samplePhase: cycle ? i / count : undefined,
    })
    root.position.y = 0
    if (name === 'jump') jumpPose({ root }, t, cap.jump)
    bind.update()
    for (const { samples, b, path } of tracks) {
      if (path === 'rotation') samples.push(...b.quaternion.toArray())
      else samples.push(b.position.x, b.position.y + root.position.y, b.position.z)
    }
  }
  const input = accessor(times, 1),
    anim = { name, samplers: [], channels: [], extras: { stp: events[name] ?? 'cycle', speed: v } }
  for (const { node, path, samples } of tracks) {
    const n = path === 'rotation' ? 4 : 3
    if (!events[name] || name === 'dribble') samples.splice(-n, n, ...samples.slice(0, n))
    const output = accessor(samples, n)
    const sampler = anim.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1
    anim.channels.push({ sampler, target: { node, path } })
  }
  doc.animations.push(anim)
  motion.dispose()
  cast.scene.getObjectByName('hips').position.copy(base)
}
doc.buffers[0].byteLength = offset
writeFileSync('assets/STP-Animations-V1.glb', pack(doc, Buffer.concat(buffers)))
console.log(doc.animations.map((a) => a.name))
