/** Aerial contact policy. Geometry and animation are supplied by the caller;
 * this module neither schedules a pose nor moves a physics body. */
type Point = { x: number; y: number; z: number }
type GroundDirection = { x: number; z: number }
export type AerialKind = 'header' | 'chest' | 'knee' | 'head'
export type AerialContactRequest = {
 kind: AerialKind
 ball: Point & { vx: number; vy: number; vz: number }
 previous?: Point
 /** World-space point on the visible front of the requested body surface. */
 surface: Point
 previousSurface?: Point
 surfaceVelocity?: Point
 facing: GroundDirection
 aim?: GroundDirection
}
export type AerialContact = {
 vx: number
 vy: number
 vz: number
 /** Dot of the inward relative direction with the access-surface normal. */
 alignment: number
 /** First overlap on the swept span, 0 to 1 (1 for an endpoint-only query). */
 fraction: number
}
const RADIUS = .115
const settings = {
 header: { pad: .037, upward: .46, cone: .18, release: 1.00, descent: .34 },
 head: { pad: .035, upward: .69, cone: .16, release: .87, descent: 1.15 },
 chest: { pad: .097, upward: .39, cone: .29, release: .68, descent: .45 },
 knee: { pad: .050, upward: .76, cone: .12, release: .77, descent: .24 },
} as const
const dot = (a: Point, b: Point) => a.x*b.x+a.y*b.y+a.z*b.z
const sub = (a: Point, b: Point): Point => ({ x: a.x-b.x, y: a.y-b.y, z: a.z-b.z })
const length = (p: Point) => Math.hypot(p.x,p.y,p.z)
const norm = (p: Point): Point => {
 const l = length(p) || 1
 return {x:p.x/l,y:p.y/l,z:p.z/l}
}
const clamp = (x: number, min: number, max: number) => Math.min(max,Math.max(min,x))
const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)

export function solveAerialContact(q: AerialContactRequest): AerialContact | undefined {
 const { ball, surface, previous, previousSurface, kind } = q
 const s = settings[kind]
 const sl = Math.hypot(q.facing.x,q.facing.z)
 const current = sub(ball,surface)
 const velocity = {x:ball.vx,y:ball.vy,z:ball.vz}
 const relative = sub(velocity,q.surfaceVelocity ?? {x:0,y:0,z:0})
 if (!finite(current) || !finite(relative) || !Number.isFinite(sl) || sl < .1) return
 const fx = q.facing.x/sl, fz = q.facing.z/sl
 const normal = norm({x:fx,y:s.upward,z:fz})
 const incoming = -dot(relative,normal)
 if (incoming < .22) return
 const radius = RADIUS+s.pad
 let at = current, fraction = 1
 if (previous) {
  const from = sub(previous,previousSurface ?? surface)
  if (!finite(from)) return
  const d = sub(current,from)
  const c = dot(from,from)-radius*radius
  if (c <= 0) fraction = 0
  else {
   const a = dot(d,d), b = dot(from,d)
   const disc = b*b-a*c
   if (a < 1e-10 || b >= 0 || disc < 0) return
   fraction = (-b-Math.sqrt(disc))/a
   if (fraction < 0 || fraction > 1) return
  }
  at = { x:from.x+d.x*fraction,y:from.y+d.y*fraction,z:from.z+d.z*fraction }
 } else if (length(current) > radius) return
 // Reject back-of-body or tangential overlaps; the center of the ball
 // should approach the visible front/up-facing side of this specific pad.
 const alignment = incoming/Math.max(.001,length(relative))
 if (dot(norm(at),normal) < s.cone || alignment < .14) return
 if (kind === 'header') {
  const ax = q.aim?.x ?? fx, az = q.aim?.z ?? fz
  const aimLength = Math.hypot(ax,az)
  const ux = Number.isFinite(aimLength) && aimLength > .12 ? ax/aimLength : fx
  const uz = Number.isFinite(aimLength) && aimLength > .12 ? az/aimLength : fz
  // Direct the ball forward or diagonally; don't flip it 180° with a
  // forehead touch simply because the stick points behind the player.
  const forward = ux*fx+uz*fz
  const dir = forward >= .23 ? {x:ux,z:uz} : norm({x:ux*.62+fx*.78,y:0,z:uz*.62+fz*.78})
  const pace = clamp(5.3+.36*incoming+.18*(q.surfaceVelocity ? length(q.surfaceVelocity) : 0),5.3,11)
  return { vx:dir.x*pace, vy:.4+alignment*.48, vz:dir.z*pace, alignment, fraction }
 }
 // Absorb rather than reverse full pace. Keep a little lateral carry from
 // the incoming pass and let gravity finish the drop, not a snap to turf.
 const lateral = clamp((ball.vx*fz-ball.vz*fx)*.12,-.75,.75)
 return { vx:fx*s.release+fz*lateral, vy:-s.descent, vz:fz*s.release-fx*lateral, alignment, fraction }
}
