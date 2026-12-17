import { projection } from './projection.js'
import { makeProbe } from './diagnostics.js'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { loadActors, createActor } from './game/src/actors'
import { bindMaster } from './retarget'
export async function scene(el) {
  if (new URLSearchParams(location.search).has('lite')) return projection(el)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {alpha:true,antialias:devicePixelRatio < 2, powerPreference:'high-performance'})
  if (!context) return projection(el)
  canvas.addEventListener('webglcontextlost', () => window.stpStartup.fail('Le navigateur a interrompu la 3D. Ferme les onglets inutilisés puis réessaie.'))
  const renderer = new T.WebGLRenderer({
      canvas, context,
      alpha: true,
      antialias: devicePixelRatio < 2,
      powerPreference: 'high-performance',
    }),
    s = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.04, 110)
  el.prepend(renderer.domElement)
  let limit = 1.5
  const resize = () => {
    camera.aspect = el.clientWidth / el.clientHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(limit, devicePixelRatio))
    renderer.setSize(el.clientWidth, el.clientHeight, false)
  }
  new ResizeObserver(resize).observe(el)
  resize()
  function sun(x, y, z, v, c) {
    const light = new T.DirectionalLight(c, v)
    light.position.set(x, y, z)
    s.add(light)
  }
  sun(4, 5, 4, 1.58, 0xffeee0)
  sun(-4, 1, 3, 1.02, 0xd4e4ff)
  sun(-2, 4, -3, 2.1, 0xfff6e8)
  s.add(new T.HemisphereLight(0xfffaf4, 0xe3d3cc, 1.02))
  function model(promise, name) {
    return promise.then((item) => {
      window.stpStartup.done(name)
      return item
    }).catch((error) => {
      console.error(error)
      throw Error('Chargement impossible pour « '+name+' ». Vérifie ta connexion ou ouvre le lien dans Safari.')
    })
  }
  let percent = -1
  const [file] = await Promise.all([
    model(new GLTFLoader().loadAsync(window.stpMaster, (e) => {
      if (!e.lengthComputable || !e.total) return
      const next = Math.floor(e.loaded * 100 / e.total)
      if (next !== percent) window.stpStartup.status('Joueur maître  ·  ' + next + ' %')
      percent = next
    }), 'Joueur maître'),
    model(loadActors(), 'Équipe'),
  ])
  delete window.stpCast
  delete window.stpMaster
  const actors = Array.from({ length: 8 }, (_, i) => createActor(i)),
    hero = actors[0]
  const master = bindMaster(hero, file.scene)
  const pitch = new T.Group(),
    stage = new T.Group()
  s.add(pitch, stage, ...actors.map((a) => a.root))
  function mesh(parent, g, color, x, y, z, opacity = 1) {
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color,
        transparent: opacity !== 1,
        opacity,
        depthWrite: opacity === 1,
        side: T.DoubleSide,
      }),
    )
    parent.add(m)
    m.position.set(x, y, z)
    return m
  }
  function ring(parent, r, w, c, x = 0, z = 0) {
    const m = mesh(parent, new T.RingGeometry(r - w, r, 96), c, x, 0.009, z)
    m.rotation.x = -Math.PI / 2
    return m
  }
  for (const r of [0.88, 1.04, 1.08, 1.75, 2.6]) ring(stage, r, 0.006, 0x446171)
  const grid = new T.GridHelper(16, 32, 0x477080, 0x385065)
  grid.material.opacity = 0.38
  grid.material.transparent = true
  stage.add(grid)
  function box(x, z, w, d, c = 0xdbf8da, y = 0.002, h = 0.004) {
    return mesh(pitch, new T.BoxGeometry(w, h, d), c, x, y, z)
  }
  box(0, 0, 100, 100, 0x142a2a, -0.06, 0.02)
  for (let i = 0; i < 16; i++) box(-15 + i * 2, 0, 2, 16, i % 2 ? 0x247455 : 0x206d50, -0.02, 0.04)
  ring(pitch, 2.6, 0.06, 0xdbf8da)
  box(0, 0, 0.06, 16)
  for (const d of [-1, 1]) {
    box(0, 8 * d, 32, 0.08)
    box(16 * d, 0, 0.08, 16)
    box(11.9 * d, 0, 0.07, 9)
    box(0, 8.35 * d, 34, 0.12, 0x243b43, 0.34, 0.68)
    for (const z of [-1, 1]) {
      box(14 * d, z * 4.5, 4, 0.065)
      box(16 * d, 2.23 * z, 0.09, 0.09, 0xffffff, 1, 2)
    }
    box(16 * d, 0, 0.09, 4.52, 0xffffff, 2, 0.1)
    for (let i = 0; i <= 20; i++) box(16.8 * d, i * 0.223 - 2.23, 0.018, 0.018, 0x89bba6, 1, 2)
    for (let i = 0; i <= 10; i++) box(16.8 * d, 0, 0.018, 4.46, 0x89bba6, i * 0.2, 0.018)
  }
  const shadow = actors.map(() => {
    const o = mesh(s, new T.CircleGeometry(0.38, 32), 0x07121b, 0, 0.006, 0, 0.38)
    o.rotation.x = -Math.PI / 2
    o.scale.y = 0.64
    return o
  })
  const ball = new T.Mesh(
    new T.SphereGeometry(0.115, 20, 16),
    new T.MeshStandardMaterial({ color: 0xffffff }),
  )
  const pattern = new T.Mesh(
    new T.IcosahedronGeometry(0.116, 0),
    new T.MeshBasicMaterial({ color: 0x18202d, wireframe: true }),
  )
  ball.add(pattern)
  s.add(ball)
  const cursor = ring(pitch, 0.51, 0.044, 0xd2fc58)
  const dots = [0, 1].map((i) => ring(s, 0.115, 0.025, i ? 0x5bddff : 0xd2fc58))
  const probe = makeProbe(actors),
    marker = mesh(s, new T.SphereGeometry(0.021, 12, 8), 0xffbf55, 0, 0, 0)
  marker.material.depthTest = false
  marker.renderOrder = 12
  const helpers = [master.wrap, master.source, ...actors.slice(1).map((a) => a.root)].map((o) => {
    const h = new T.SkeletonHelper(o)
    h.material.depthTest = false
    h.material.transparent = true
    h.renderOrder = 10
    s.add(h)
    return h
  })
  let previous = -1,
    wire = false
  function select(i, showWire) {
    if (previous === i && wire === showWire) return actors[i]
    previous = i
    wire = showWire
    master.wrap.visible = i === 0
    master.source.visible = false
    for (const [j, a] of actors.entries())
      a.root.traverse((o) => {
        if (o.isMesh) o.material.wireframe = j === i && showWire
      })
    return actors[i]
  }
  function render({ play, index, dual, bones, feet, wide, yaw, p, b, dt, clip, zoom }) {
    const a = actors[index],
      r = a.root
    if (!index || dual || play) master.update()
    stage.visible = !play
    pitch.visible = play
    cursor.position.set(p.x, 0.011, p.z)
    helpers.forEach((h, i) => (h.visible = !play && bones && i === (index === 0 ? 0 : index + 1)))
    dots.forEach((d, i) => {
      d.visible = !play && feet
      d.position.set(a.feet[i].x, 0.014, a.feet[i].z)
    })
    actors.forEach((a, i) => {
      const o = shadow[i]
      o.visible = a.root.visible
      o.position.set(a.root.position.x, 0.006, a.root.position.z)
    })
    marker.visible = !!b && !play && feet
    if (marker.visible) {
      const surface = clip === 'shoot' ? 'laces' : clip === 'shield' ? 'sole' : 'inside'
      const m = probe(index, -1, surface, b)
      marker.position.copy(m.point)
      marker.material.color.setHex(m.aligned ? 0xd2fc58 : 0xffbf55)
    }
    ball.visible = !!b
    if (b) {
      ball.position.set(b.x, b.y, b.z)
      ball.rotation.x += (dt * b.vz) / 0.115
      ball.rotation.z -= (dt * b.vx) / 0.115
    }
    if (play) {
      const f = Math.min(1.62, Math.max(1, 1 / camera.aspect))
      const x = wide ? 0 : T.MathUtils.clamp(p.x + 1.6, -12, 12),
        z = wide ? 0 : p.z * 0.7
      camera.position.set(x, wide ? 27 * f : 9 * f, z + (wide ? 16 : 9) * f)
      camera.lookAt(x, 0, z)
    } else {
      const dist = ((dual ? 4.7 : 3.85) / zoom) * Math.max(1, (dual ? 1.14 : 0.68) / camera.aspect)
      camera.position.set(Math.sin(yaw) * dist, 1.33, Math.cos(yaw) * dist)
      camera.lookAt(0, 0.92, 0)
    }
    renderer.render(s, camera)
  }
  return {
    actors,
    render,
    select,
    master,
    renderer,
    eco() {
      if (limit > 1) {
        limit = 1
        resize()
      }
    },
  }
}
