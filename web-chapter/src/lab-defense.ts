/**
 * Decisions only. Returned velocities are requests for the movement/physics
 * owner, not a contact or a body mutation. A valid zone does not prove that
 * the animated foot actually struck the ball; the caller must check that.
 */
export type DefenseKind = 'stand' | 'slide' | 'intercept'
export type DefensePhase = 'ready' | 'windup' | 'active' | 'recovery'
export type DefenseInput = {
  x: number
  z: number
  jockey?: boolean
  tackle?: 'stand' | 'slide'
  upgradeStand?:boolean
  intercept?: boolean
  /** Optional absolute attacker position. Otherwise retain the current heading. */
  focusX?: number
  focusZ?: number
}
export type DefensePlayer = { x: number; z: number; vx: number; vz: number; fx: number; fz: number }
export type DefenseBall = { x: number; y: number; z: number; vx: number; vy: number; vz: number }
export type DefenseContact = { kind: DefenseKind; vx: number; vy: number; vz: number }
export type DefenseFrame = {
  vx: number
  vz: number
  facingX: number
  facingZ: number
  action: 'none' | 'jockey' | DefenseKind
  phase: DefensePhase
  /** Seconds since the move was begun; useful to align visual contact. */
  age: number
  /** A horizontal reachable-zone proposal; never a confirmed collision. */
  contact: DefenseContact | null
}

type Point = { x: number; z: number }
const LENGTHS: Record<DefenseKind, [number, number, number]> = {
  stand: [.07, .13, .32],
  slide: [.09, .24, .48],
  intercept: [.035, .14, .21],
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const unit = (x: number, z: number, fx = 0, fz = 1): Point => {
  const len = Math.hypot(x, z)
  return len > 1e-6 ? {x: x / len, z: z / len} : {x: fx, z: fz}
}
const dot = (a: Point, b: Point) => a.x * b.x + a.z * b.z
const local = (heading: Point, x: number, z: number) =>
  ({ front: x * heading.x + z * heading.z, side: x * heading.z - z * heading.x })
const inOval = (front: number, side: number, ahead: number, lateral: number, behind: number) =>
  front >= -behind && (Math.max(0, front) / ahead) ** 2 + (side / lateral) ** 2 <= 1

/**
 * Predict the closest point of an incoming low pass in the defender's
 * frame. Stationary, receding, overhead and behind-the-heel balls aren't
 * jobs for the interception action.
 */
export function interceptionLane(player: DefensePlayer, ball: DefenseBall, heading = unit(player.fx, player.fz)) {
  const x = ball.x - player.x, z = ball.z - player.z
  const vx = ball.vx - player.vx, vz = ball.vz - player.vz
  const v2 = vx * vx + vz * vz, closing = -(x * vx + z * vz)
  if (Math.hypot(ball.vx, ball.vz) < 1.15 || v2 < .42 || closing < .09 ||
      Math.hypot(x, z) > 2.45 || ball.y > .48) return null
  const time = closing / v2
  if (time > .34 || time < .009) return null
  const closest = {x: x + vx * time, z: z + vz * time}
  const {front, side} = local(heading, closest.x, closest.z)
  const height = ball.y + ball.vy * time - 4.9 * time * time
  const arriving = local(heading, x, z)
  if (height > .33 || arriving.front < -.1 || !inOval(front, side, .57, .51, .08)) return null
  return {time, front, side}
}

export class LabDefense {
  private kind: DefenseKind | null = null
  private age = 0
  private heading: Point = {x: 0, z: 1}
  private usedContact = false
  private lastTackle: DefenseInput['tackle']
  private slideSpeed = 0

  reset(): void {
    this.kind = null
    this.age = 0
    this.heading = {x: 0, z: 1}
    this.usedContact = false
    this.lastTackle = undefined
    this.slideSpeed = 0
  }

  /** Consume only after physics/animation has verified the real contact. */
  acknowledgeContact(): void {
    if (this.kind && this.phase() === 'active') this.usedContact = true
  }

  private phase(): DefensePhase {
    if (!this.kind) return 'ready'
    const [windup, active] = LENGTHS[this.kind]
    return this.age < windup ? 'windup' : this.age < windup + active ? 'active' : 'recovery'
  }

  sample(dt: number, input: DefenseInput, player: DefensePlayer, ball: DefenseBall): DefenseFrame {
    const clock = clamp(dt, 0, .1)
    if (this.kind) {
      this.age += clock
      const [windup, active, recovery] = LENGTHS[this.kind]
      if (this.age >= windup + active + recovery) this.kind = null
    }
    const magnitude = clamp(Math.hypot(input.x, input.z), 0, 1)
    const facing = unit(player.fx, player.fz)
    const track = Number.isFinite(input.focusX) && Number.isFinite(input.focusZ)
      ? unit(input.focusX! - player.x, input.focusZ! - player.z, facing.x, facing.z) : facing
    const direction = unit(input.x, input.z, track.x, track.z)
    const tackle = input.tackle && input.tackle !== this.lastTackle ? input.tackle : undefined
    this.lastTackle = input.tackle
    const start = (kind: DefenseKind, heading: Point) => {
      this.kind = kind
      this.heading = heading
      this.age = 0
      this.usedContact = false
      this.slideSpeed = clamp(dot(heading, {x: player.vx, z: player.vz}), 0, 4)
    }
    if (tackle&&(!this.kind||input.upgradeStand&&tackle==='slide'&&this.kind==='stand'&&!this.usedContact)){
      start(tackle, magnitude > .21 ? direction : track)
    }
    if (!this.kind && (input.intercept ?? input.jockey)) {
      const lane = interceptionLane(player, ball, track)
      if (lane) {
        // Read a passing lane, not the current ball position. No sweeping
        // motion toward a player running behind the defender.
        const lateral = clamp(lane.side * .75, -.45, .45)
        start('intercept', unit(track.x + track.z * lateral, track.z - track.x * lateral))
        // Decide early, but don't spend the active interval before the
        // incoming ball reaches the reachable oval.
        this.age=-clamp(lane.time-.185,0,.15)
      }
    }
    if (!this.kind) {
      if (!input.jockey) return {vx: player.vx, vz: player.vz, facingX: facing.x, facingZ: facing.z,
        action: 'none', phase: 'ready', age: 0, contact: null}
      const {front, side} = local(track, direction.x, direction.z)
      const along = front * (front < 0 ? 1.48 : 1.92) * magnitude
      const across = side * 2.25 * magnitude
      return {vx: track.x * along + track.z * across, vz: track.z * along - track.x * across,
        facingX: track.x, facingZ: track.z, action: 'jockey', phase: 'ready', age: 0, contact: null}
    }
    const kind = this.kind, heading = this.heading, phase = this.phase()
    const [windup, active, recovery] = LENGTHS[kind]
    let speed: number
    if (kind === 'slide') {
      const fade = phase === 'recovery' ? clamp(1 - (this.age - windup - active) / (recovery * .57), 0, 1) : 1
      speed = (2.9 + this.slideSpeed * .56) * fade * (phase === 'windup' ? .61 : 1)
    } else {
      const wind = phase === 'windup' ? .35 : phase === 'active' ? 1 : .22
      speed = (kind === 'stand' ? 1.48 : .82) * wind
    }
    let contact: DefenseContact | null = null
    if (phase === 'active' && !this.usedContact) {
      const rel = local(heading, ball.x - player.x, ball.z - player.z)
      const [ahead, lateral, behind, height] =
        kind === 'slide' ? [1.01, .36, .05, .27] :
        kind === 'stand' ? [.70, .31, .035, .31] : [.62, .53, .075, .34]
      if (ball.y >= .04 && ball.y <= height && inOval(rel.front, rel.side, ahead, lateral, behind)) {
        const push = kind === 'slide' ? 5.26 : kind === 'stand' ? 3.48 : 1.28
        const flank = clamp(rel.side, -.36, .36) * (kind === 'intercept' ? .55 : 2.2)
        contact = {kind, vx: heading.x * push + heading.z * flank,
          vy: kind === 'slide' ? .33 : kind === 'stand' ? .11 : 0,
          vz: heading.z * push - heading.x * flank}
      }
    }
    return {vx: heading.x * speed, vz: heading.z * speed, facingX: heading.x, facingZ: heading.z,
      action: kind, phase, age: this.age, contact}
  }
}
