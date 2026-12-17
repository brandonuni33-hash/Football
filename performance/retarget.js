import { Quaternion, Vector3, Group } from 'three'
// World bind frames, in model coordinates. Preserve twist by expressing source
// joint deltas in the bind basis of each destination parent, never copy Euler angles.
export function bindMaster(actor, scene) {
  const source = actor.root.children[0],
    root = actor.root,
    wrap = new Group()
  wrap.add(scene)
  root.add(wrap)
  const map = { hips: 'Hips', spine: 'Spine', chest: 'Chest', neck: 'Neck', head: 'Head' }
  for (const side of ['left', 'right']) {
    for (const [a, b] of Object.entries({
      upper_arm: 'UpperArm',
      lower_arm: 'Forearm',
      hand: 'Hand',
      upper_leg: 'Thigh',
      lower_leg: 'Shin',
      foot: 'Foot',
    }))
      map[side + '_' + a] = b + (side === 'left' ? 'L' : 'R')
  }
  const links = Object.entries(map).map(([name, target]) => {
    const a = source.getObjectByName(name),
      b = scene.getObjectByName(target)
    if (!a || !b) throw Error('Os manquant ' + target)
    const basis = b.parent.getWorldQuaternion(new Quaternion()),
      rest = b.quaternion.clone()
    return { a, b, left: basis.clone().invert(), right: basis.multiply(rest), key: name }
  })
  const src = links[0].a,
    dst = links[0].b,
    base = dst.position.clone(),
    ref = src.position.clone()
  const v = new Vector3(),
    q = new Quaternion()
  scene.traverse((o) => {
    if (o.isSkinnedMesh) o.frustumCulled = false
  })
  // Cache extremal stud/sole samples in local bone space once per skin.
  root.updateMatrixWorld(true)
  const soles = ['L', 'R'].map((side) => {
    const foot = scene.getObjectByName('Foot' + side)
    const inv = foot.matrixWorld.clone().invert(),
      vertices = []
    scene.traverse((o) => {
      if (!o.isSkinnedMesh || !/^2[456]_/.test(o.name)) return
      if (o.name.endsWith(side === 'L' ? '_D' : '_G')) return
      for (let i = 0; i < o.geometry.attributes.position.count; i++) {
        const p = o.getVertexPosition(i, new Vector3()).applyMatrix4(o.matrixWorld)
        if (p.x > 0 === (side === 'L')) vertices.push(p.applyMatrix4(inv))
      }
    })
    const points = new Set()
    if (vertices.length)
      for (let x = -2; x <= 2; x++)
        for (let y = -2; y <= 2; y++)
          for (let z = -2; z <= 2; z++) {
            const dir = new Vector3(x, y, z)
            points.add(vertices.reduce((a, b) => (a.dot(dir) > b.dot(dir) ? a : b)))
          }
    return { foot, points }
  })
  const armAdjust = [-0.16, 0.16].map((x) => new Quaternion().setFromAxisAngle(axis, x))
  return {
    source,
    wrap,
    update() {
      wrap.scale.x = Math.sign(source.scale.x)
      dst.position.copy(base).add(v.subVectors(src.position, ref))
      for (const { a, b, left, right, key } of links) {
        q.copy(a.quaternion)
        // compensate for the wider A pose of the master
        if (key.endsWith('upper_arm')) q.multiply(armAdjust[key.startsWith('left') ? 0 : 1])
        b.quaternion.copy(left).multiply(q).multiply(right).normalize()
      }
      // Estimate the lower envelope without CPU skinning. Move the pelvis only
      // if a stud penetrates the flat pitch after the change of bind proportions.
      let floor = 0.002
      for (const { foot, points } of soles) {
        foot.updateWorldMatrix(true, false)
        const m = foot.matrixWorld.elements
        for (const p of points) floor = Math.min(floor, p.x * m[1] + p.y * m[5] + p.z * m[9] + m[13])
      }
      dst.position.y += Math.min(0.045, (0.002 - floor) / root.scale.y)
    },
  }
}
const axis = new Vector3(0, 0, 1)
