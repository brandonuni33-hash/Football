import { Vector3 } from 'three'
import { bootSurface, BALL_RADIUS } from './game/src/contact-target'
// A visual probe on the source rig. Never feed camera- or render-dependent
// values back into the authoritative physics step.
export function makeProbe(actors) {
  const pads = new Map(),
    sample = new Vector3(),
    normal = new Vector3(),
    delta = new Vector3()
  const feet = actors.map((a) => [
    a.root.children[0].getObjectByName('left_foot'),
    a.root.children[0].getObjectByName('right_foot'),
  ])
  return (i, side, surface, ball) => {
    const key = side + surface
    if (!pads.has(key)) pads.set(key, bootSurface(side, surface))
    const { pad, normal: n } = pads.get(key),
      bone = feet[i][side === 1 ? 0 : 1]
    bone.updateWorldMatrix(true, false)
    sample.copy(pad).applyMatrix4(bone.matrixWorld)
    delta.set(ball.x, ball.y, ball.z).sub(sample)
    normal.copy(n).transformDirection(bone.matrixWorld)
    const gap = delta.length() - BALL_RADIUS,
      dot = normal.dot(delta.normalize())
    return { point: sample, gap, dot, aligned: Math.abs(gap) <= 0.013 && dot > 0.86 }
  }
}
