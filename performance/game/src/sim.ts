import { Sequence, sequences } from './combinations'
import { eventSession } from '../../simulation.js'
import { capabilities, exert, resolve } from '../../engine.js'
import { Dribble, type Contact } from './boot'
import { CityPhysics, preparePhysics, X, Z, scale, tick } from './physics'
import { RULES, clamp, normalize, distance } from './lab/constants.js'
import { assertPossessionInvariant, createMatchState, resetAfterGoal } from './lab/matchState.js'
import { givePossession, clearPossession } from './lab/possession.js'
import { movePlayer, interceptOrReceive, maybeFlagImprecisePass } from './lab/movement.js'
import { resolvePlayerCollisions } from './lab/playerCollisions.js'
import { startShot, startPass, startTackle, startProtection, requestCall } from './lab/actions.js'
import { moveGoalkeepers } from './lab/goalkeepers.js'
import { collectAIInputs } from './lab/ai.js'
import { reactToBodyFeint } from './lab/footwork.js'

export type Input = {
  x: number
  z: number
  aimX?: number
  aimZ?: number
  sprint?: boolean
  shield?: boolean
  brake?: boolean
  jump?: boolean
  pass?: boolean
  shoot?: boolean
  feint?: boolean
  call?: boolean
  tackle?: boolean
}
export type Action =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'brake'
  | 'turn'
  | 'dribble'
  | 'pass'
  | 'shoot'
  | 'shield'
  | 'tackle'
  | 'feint'
  | 'save'
  | 'control'
type Team = 0 | 1
export type Player = {
  id: number
  name: string
  team: Team
  x: number
  z: number
  vx: number
  vz: number
  fx: number
  fz: number
  boot?: Contact
  keeper: boolean
  action: Action
  actionTime: number
  hasBall: boolean
  calling: boolean
}
export type MatchEvent = {
  type:
    | 'goal'
    | 'shoot'
    | 'pass'
    | 'save'
    | 'tackle'
    | 'call'
    | 'feint'
    | 'interception'
    | 'touch'
    | 'restart'
    | 'end'
  player: number
  team: Team
}
type Intent = {
  moveX?: number
  moveY?: number
  controlX?: number
  controlY?: number
  rapidHeld?: boolean
  jockeyHeld?: boolean
  passPressed?: boolean
  shootPressed?: boolean
  tacklePressed?: boolean
  protectPressed?: boolean
  targetId?: string
}
type Kick = { i: number; shot: boolean; x: number; y: number; target: string | null; delay: number }
type LabState = ReturnType<typeof createMatchState>
type State = Omit<
  LabState,
  'ball' | 'players' | 'lastTechnicalError' | 'possession' | 'lastPossessionTeam'
> & {
  ball: Omit<LabState['ball'], 'ownerId' | 'lastTouchId' | 'targetId' | 'phase'> & {
    phase: string
    ownerId: string | null
    lastTouchId: string | null
    targetId: string | null
  }
  players: (LabState['players'][number] & {
    cushionX?: number
    cushionY?: number
    orientedTouchKick?: boolean
    orientedTouchReleasePending?: boolean
  })[]
  possession: { team: string | null; playerId: string | null; duel: unknown }
  lastPossessionTeam: string
  lastTechnicalError: null | { playerId: string; team: string; type: string; at: number }
}
const teamOf = (i: number): Team => (i < 3 || i === 6 ? 0 : 1)
const tapKeys = ['pass', 'shoot', 'feint', 'call', 'tackle', 'jump'] as const
const firstName = ['Toi', 'Kemi', 'Rudhi', 'Nassim', 'Ilyes', 'Sofiane', 'Gardien', 'Gardien']
export const MATCH_DURATION = 180

export async function createMatch(name = 'Toi', left = false) {
  await preparePhysics()
  return new Match(name, left)
}

export class Match {
  skill = 'body'
  strike = 'standard'
  distribution = 'ground'
  private sequence: Sequence | null = null
  private bend = 0
  history: object[] = []
  private session: any
  private aerial = 0
  flight = -1
  beginSession(matchId: string, player: any) {
    this.session = eventSession(matchId, [player, ...this.players.slice(1)])
    this.history = []
  }
  result() {
    if (!this.session) throw Error('beginSession requis')
    const { session, summary } = this.session
    const facts = summary()
    const rating = clamp(
      6 +
        facts.goals * 0.85 +
        facts.assists * 0.52 +
        this.stats.tackles * 0.13 +
        this.stats.interceptions * 0.1,
      1,
      10,
    )
    return {
      matchId: session.id,
      home: true,
      rating,
      ...facts,
      goalEvents: structuredClone(session.goalEvents),
      events: structuredClone(this.history),
      minutesPlayed: Math.ceil(this.elapsed / 60),
      stats: { ...this.stats },
      started: true,
      passes: this.stats.passes,
      shots: this.stats.shots,
      tackles: this.stats.tackles,
      interceptions: this.stats.interceptions,
      playerPlayed: true,
    }
  }
  profiles: any[] = []
  workload = Array(6).fill(0)
  lastAction: any = null
  lastTouch: any = null
  receivedAt = -1
  measuredGap: number | null = null
  setFoot(left: boolean) {
    this.feet = new Dribble(left ? 1 : -1)
  }
  drill(pass = true, loft = 0, defend = false) {
    this.aerial = loft
    this.flight = -1
    this.goalPause = 0
    this.feet.reset()
    const s = this.state,
      h = s.players[0]
    this.reset()
    this.taps = {}
    this.lift = null
    clearPossession(s)
    Object.assign(h, {
      x: 500,
      y: 270,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      recoveryRemaining: 0,
      orientedTouchRemaining: 0,
      recentBallLossRemaining: 0,
      protectionRemaining: 0,
    })
    for (const [i, p] of s.players.entries())
      if (i > 0) Object.assign(p, { x: i < 3 ? 320 : 740 + (i - 3) * 45, y: i % 2 ? 170 : 370, vx: 0, vy: 0 })
    if (defend) {
      const o = s.players[3]
      Object.assign(o, {
        x: 537,
        y: 270,
        facingX: -1,
        facingY: 0,
        recoveryRemaining: 0,
        protectionRemaining: 0,
      })
      givePossession(s, o.id)
      Object.assign(s.ball, { x: 523, y: 270, vx: 0, vy: 0 })
    } else if (pass)
      Object.assign(s.ball, {
        x: 592,
        y: 270,
        vx: -315,
        vy: 0,
        phase: 'pass',
        ownerId: null,
        lastTouchId: s.players[1].id,
        targetId: h.id,
        passStartedAt: s.elapsed,
      })
    else {
      givePossession(s, h.id)
      Object.assign(s.ball, { x: 514, y: 270, vx: 0, vy: 0 })
    }
    this.physics.reset(s.ball, [...s.players, ...s.goalkeepers])
    this.ball = { x: X(s.ball.x), z: Z(s.ball.y), y: 0.115, vx: s.ball.vx * scale, vy: 0, vz: 0 }
    this.lastTouch = this.lastAction = null
    this.measuredGap = null
    this.receivedAt = -1
    this.sync()
  }
  players: Player[] = firstName.map((name, id) => ({
    id,
    name,
    team: teamOf(id),
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    fx: 1,
    fz: 0,
    keeper: id >= 6,
    action: 'idle',
    actionTime: 0,
    hasBall: false,
    calling: false,
  }))
  ball = { x: 0, y: 0.115, z: 0, vx: 0, vy: 0, vz: 0 }
  owner = 1
  score: [number, number] = [0, 0]
  elapsed = 0
  finished = false
  stats = { goals: 0, assists: 0, passes: 0, shots: 0, tackles: 0, interceptions: 0, touches: 0 }
  events: MatchEvent[] = []
  goalPause = 0
  private state: State = createMatchState({ aiLevel: 75, gameSpeedLevel: 80, passSpeedLevel: 72 })
  private physics = new CityPhysics()
  private accumulated = 0
  private taps: Partial<Input> = {}
  private tappedAim: { x: number; y: number } | null = null
  private animHold = Array<number>(8).fill(0)
  private kick: Kick | null = null
  private releaseTime = 0
  private lastGoal: Team = 0
  private assistedBy = -1
  private passedTo = -1
  private onetouch: { shot: boolean; x: number; y: number; until: number } | null = null
  private lift: number | null = null
  private id(key: string | null) {
    return this.state.players.findIndex((p) => p.id === key)
  }
  private feet: Dribble
  constructor(name: string, left = false) {
    this.feet = new Dribble(left ? 1 : -1)
    this.players[0].name = name
    this.reset()
  }
  private reset() {
    this.kick = null
    this.sequence = null
    this.bend = 0
    this.releaseTime = 0
    this.onetouch = null
    this.assistedBy = this.passedTo = -1
    this.animHold.fill(0)
    const s = this.state
    this.physics.reset(s.ball, [...s.players, ...s.goalkeepers])
    this.ball = { x: X(s.ball.x), z: Z(s.ball.y), y: 0.115, vx: 0, vy: 0, vz: 0 }
    this.sync()
  }
  get receiving() {
    return this.state.ball.phase === 'pass' && this.state.ball.targetId === this.state.players[0].id
  }
  dispose() {
    this.physics.dispose()
  }
  step(dt: number, input: Input = { x: 0, z: 0 }) {
    this.events.length = 0
    if (this.finished || !Number.isFinite(dt)) return
    this.accumulated += clamp(dt, 0, 0.25)
    for (const key of tapKeys) if (input[key]) this.taps[key] = true
    if (input.pass || input.shoot) {
      this.tappedAim =
        Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > 0.12
          ? { x: input.aimX ?? 0, y: input.aimZ ?? 0 }
          : { x: input.x, y: input.z }
    }
    while (this.accumulated + 1e-10 >= tick && !this.finished) {
      this.accumulated -= tick
      if (this.goalPause > 0) {
        this.goalPause = Math.max(0, this.goalPause - tick)
        if (this.goalPause <= 0) {
          if (this.score[this.lastGoal] >= RULES.scoreToWin || this.elapsed >= MATCH_DURATION) this.end()
          else {
            this.state = resetAfterGoal(this.state, this.lastGoal ? 'away' : 'home')
            this.reset()
            this.event('restart', this.owner)
          }
        }
      } else {
        this.advance(input)
        this.sync()
        if (!this.goalPause && this.elapsed >= MATCH_DURATION) this.end()
      }
      this.taps = {}
      this.tappedAim = null
    }
  }
  private end() {
    this.finished = true
    this.event('end', -1, this.score[0] >= this.score[1] ? 0 : 1)
  }
  private event(type: MatchEvent['type'], player: number, team = teamOf(player)) {
    this.events.push({ type, player, team })
    if (this.session)
      this.history.push({ matchId: this.session.session.id, type, player, team, at: this.state.elapsed })
  }
  private animate(i: number, action: Action, duration: number) {
    this.animHold[i] = duration
    this.players[i].action = action
    this.players[i].actionTime = 0
  }
  private sync() {
    const s = this.state
    this.owner = this.id(s.ball.ownerId)
    if (this.owner !== 0) {
      this.feet.reset()
      this.sequence = null
    }
    this.players[0].boot = this.sequence?.contact ?? this.feet.contact
    this.elapsed = s.elapsed
    const raw = [...s.players, ...s.goalkeepers]
    this.players.forEach((p, i) => {
      const r = raw[i],
        pl = s.players[i]
      const prev = Math.hypot(p.vx, p.vz)
      const prevDot = p.fx * r.facingX + p.fz * r.facingY
      p.x = X(r.x)
      p.z = Z(r.y)
      p.vx = r.vx * scale
      p.vz = r.vy * scale
      p.fx = r.facingX
      p.fz = r.facingY
      p.hasBall = i === this.owner
      p.calling = !p.hasBall && pl?.callRemaining > 0 && s.possession.team === r.team
      if (this.animHold[i] > 0) return
      const speed = Math.hypot(p.vx, p.vz)
      if (prevDot < 0.15 && prev > 2 && !p.keeper) return this.animate(i, 'turn', 0.16)
      const next: Action =
        pl?.protectionRemaining > 0
          ? 'shield'
          : pl?.jockeying || prev > speed + (this.profiles[i] ? 0.075 : 0.38)
            ? 'brake'
            : speed < 0.24
              ? 'idle'
              : p.hasBall
                ? 'dribble'
                : speed < 2
                  ? 'walk'
                  : speed > 4.65
                    ? 'sprint'
                    : 'run'
      if (p.action !== next) this.animate(i, next, 0)
    })
  }
  private advance(input: Input) {
    const s = this.state,
      b = s.ball,
      h = s.players[0]
    s.elapsed = Math.min(MATCH_DURATION, s.elapsed + tick)
    s.tick++
    this.lift = this.aerial || null
    this.aerial = 0
    if (this.flight >= 0) {
      this.flight += tick
      if (this.flight > 0.93) this.flight = -1
    }
    if (this.taps.jump && this.flight < 0 && !this.kick && !h.hasBall) this.flight = 0
    this.releaseTime -= tick
    for (const p of this.players) {
      p.actionTime += tick
      this.animHold[p.id] -= tick
    }
    for (const team of ['home', 'away'] as const)
      s.aiTeamCallCooldown[team] = Math.max(0, s.aiTeamCallCooldown[team] - tick)
    const aiming = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0) > 0.12
    const x = aiming ? (input.aimX ?? 0) : input.x,
      y = aiming ? (input.aimZ ?? 0) : input.z
    const receive = this.receiving
    if (b.ownerId && !h.hasBall) this.onetouch = null
    if (
      (this.taps.shoot || this.taps.pass) &&
      (receive || h.hasBall || (!b.ownerId && distance(h, b) < 95))
    ) {
      this.onetouch = {
        shot: !!this.taps.shoot,
        ...(this.tappedAim ?? { x, y }),
        until: s.elapsed + (receive ? 0.51 : 0.32),
      }
    }
    if (this.taps.call && requestCall(s, h.id)) this.event('call', 0)
    if (input.shield) startProtection(s, h.id)
    else if (h.protectionRemaining > 0) {
      h.protectionRemaining = 0
      h.protectionCooldown = RULES.protectionCooldown
    }
    if (this.taps.feint && h.hasBall && !this.kick && h.feintCooldown <= 0) {
      const side = y < 0 ? -1 : 1
      const cap = (h as any).cap
      if (cap && sequences[this.skill] && distance(h, b) < 27) {
        const exit = Math.abs(y) > 0.05 ? -Math.sign(y) : cap.foot === 'L' ? 1 : -1
        this.sequence = new Sequence(sequences[this.skill], exit, 1.19 - cap.prep * 2.2)
      }
      reactToBodyFeint(s, h, { x: -h.facingY * side, y: h.facingX * side })
      h.vx += h.facingY * side * 53
      h.vy -= h.facingX * side * 53
      this.animate(0, 'feint', 0.32)
      this.event('feint', 0)
    }
    for (const [i, profile] of this.profiles.entries()) {
      if (!profile || i >= 6) continue
      const p = s.players[i],
        c = capabilities(profile, this.workload[i])
      this.workload[i] = clamp(
        this.workload[i] +
          exert(c, scale * Math.hypot(p.vx, p.vy), tick, p.protectionRemaining > 0 ? 0.23 : 0),
        0,
        1,
      )
      Object.assign(p, { cap: c, ballControl: profile.attributes.controle, balance: c.firm * 64 })
      Object.assign(this.players[i], { cap: c })
    }
    const ai = collectAIInputs(s) as Record<string, Intent>
    const human: Intent = {
      moveX: input.x,
      moveY: input.z,
      rapidHeld: input.sprint,
      jockeyHeld: input.brake,
      controlX: receive || input.shield ? x : 0,
      controlY: receive || input.shield ? y : 0,
      tacklePressed: this.taps.tackle,
    }
    for (const [i, p] of s.players.entries()) {
      const cmd = i === 0 ? human : ai[p.id]
      if (
        this.profiles[i] &&
        this.animHold[i] <= 0 &&
        Math.hypot(p.vx, p.vy) * scale > 1.8 &&
        !this.kick &&
        (cmd.moveX ?? 0) * p.facingX + (cmd.moveY ?? 0) * p.facingY < -0.56 &&
        !cmd.jockeyHeld
      )
        this.animate(i, 'turn', 0.19)
      movePlayer(s, p, cmd, tick)
      if (cmd.protectPressed && p.hasBall) startProtection(s, p.id)
      if (cmd.tacklePressed && s.possession.team && s.possession.team !== p.team && startTackle(s, p.id)) {
        this.animate(i, 'tackle', 0.39)
        this.event('tackle', i)
        if (s.lastEvent === 'tackle_won') {
          if (i === 0) this.stats.tackles++
          this.assistedBy = this.passedTo = -1
          this.releaseTime = 0.12
        }
      }
      if (!p.hasBall || this.kick || p.recoveryRemaining > 0) continue
      if (!i && this.onetouch && this.onetouch.until >= s.elapsed) {
        this.begin(i, this.onetouch.shot, this.onetouch.x, this.onetouch.y, null)
        this.onetouch = null
      } else if (i && (cmd.passPressed || cmd.shootPressed)) {
        this.begin(i, !!cmd.shootPressed, 0, 0, cmd.targetId ?? null)
      }
    }
    moveGoalkeepers(s, tick)
    resolvePlayerCollisions(s)
    if (this.kick) this.release()
    this.playBall()
    if (!assertPossessionInvariant(s)) throw Error('Inconsistent ball owner')
  }
  private begin(i: number, shot: boolean, x: number, y: number, target: string | null) {
    const s = this.state,
      p = s.players[i],
      dir = i < 3 ? 1 : -1
    if (shot) {
      const keeper = s.goalkeepers[1 - teamOf(i)]
      const side = Math.abs(y) > 0.16 ? Math.sign(y) : keeper.y <= 270 ? 1 : -1
      const pressure = Math.min(...s.players.filter((q) => q.team !== p.team).map((q) => distance(q, p)))
      const pace = clamp(Math.hypot(p.vx, p.vy) / 166, 0, 1)
      const error = (p as any).cap
        ? 0
        : (i ? 10 : 2) +
          clamp((55 - pressure) * 0.55, 0, 19) +
          Math.abs(p.y - 270) * 0.023 +
          pace ** 3 * 16 +
          Math.abs(p.vy) * 0.055
      x = (dir === 1 ? 966 : 34) - s.ball.x
      y =
        270 +
        side * (i ? 45 : Math.abs(y) > 0.16 ? 32 + 21 * Math.min(1, Math.abs(y)) : 39) -
        s.ball.y +
        Math.sin(s.tick * 1.615) * error
    } else if (target) {
      const t = s.players[this.id(target)]
      if (t) {
        x = t.x - p.x
        y = t.y - p.y
      }
    }
    const cap = (p as any).cap
    if (!i) this.sequence = null
    const delay = cap ? cap.prep + (shot ? 0.025 : 0) : 0.09
    Object.assign(this.players[i], { contactTime: delay })
    this.kick = { i, shot, x, y, target, delay }
    this.animate(i, shot ? 'shoot' : 'pass', shot ? 0.57 : 0.45)
  }
  private release() {
    const k = this.kick!,
      s = this.state,
      p = s.players[k.i],
      b = s.ball
    if (!p.hasBall) {
      this.kick = null
      return
    }
    const dir = normalize(k.x, k.y)
    if (dir.magnitude > 0.1) {
      p.facingX = dir.x
      p.facingY = dir.y
    }
    k.delay -= tick
    if (k.delay > 0) return
    if (distance(b, p) > 26 && k.delay > -0.085) {
      this.players[k.i].actionTime = 0.05
      return
    }
    if (distance(b, p) > 32) {
      this.kick = null
      clearPossession(s)
      return
    }
    this.kick = null
    const stability = clamp(
      1 - Math.hypot(p.vx, p.vy) ** 2 / 260000 - (p.orientedTouchRemaining > 0 ? 0.05 : 0),
      0.82,
      1,
    )
    const ok = k.shot ? startShot(s, p.id, k, (k.i ? 0.89 : 1) * stability) : startPass(s, p.id, k.target, k)
    if (!ok) return
    const cap = (p as any).cap
    if (cap) {
      const target = s.players[this.id(b.targetId)]
      const pressure = clamp(
        1 - Math.min(...s.players.filter((q) => q.team !== p.team).map((q) => distance(q, p))) / 79,
        0,
        1,
      )
      const result = resolve(
        k.shot ? 'shoot' : 'pass',
        cap,
        {
          pressure,
          speed: Math.hypot(p.vx, p.vy) * scale,
          distance: target ? distance(p, target) * scale : Math.hypot(k.x, k.y) * scale,
          direction: Math.atan2(b.vy, b.vx),
          support: stability,
          stakes: k.shot ? 0.7 : 0,
          angle: Math.atan2(b.vy, b.vx) - Math.atan2(p.vy || p.facingY, p.vx || p.facingX),
        },
        Math.sin(s.tick * 1.615 + k.i),
      )
      if (!k.i) {
        const mode = k.shot ? this.strike : this.distribution
        if (mode === 'placed' || mode === 'curl') {
          result.speed *= 0.85
          result.angle -= 0.3 * result.error
          result.error *= 0.7
        }
        if (mode === 'curl') {
          this.bend = (k.y > 0 ? -1 : 1) * 0.52
          result.angle -= this.bend * 0.21
        }
        if (mode === 'lob') result.speed *= 0.64
        if (mode === 'through') {
          result.speed *= 1.13
        }
        result.variant = mode
      }
      b.vx = (Math.cos(result.angle) * result.speed) / scale
      b.vy = (Math.sin(result.angle) * result.speed) / scale
      if (!k.i) this.lastAction = result
    }
    this.releaseTime = 0.22
    this.lift = k.shot ? stability * Math.min(4.6, 1.8 + Math.abs(k.x) * 0.007) : 0.44
    if (!k.i && k.shot && this.strike === 'lob') this.lift = 5.6
    if (!k.i && !k.shot && this.distribution === 'high') this.lift = 4.4
    if (!k.shot) this.passedTo = this.id(b.targetId)
    if (!k.i) k.shot ? this.stats.shots++ : this.stats.passes++
    p.orientedTouchRemaining = 0
    this.event(k.shot ? 'shoot' : 'pass', k.i)
  }
  /** Impulse-based dribbling. The boot aims for a contact point, never teleports the ball. */
  private carry(i: number) {
    const s = this.state,
      b = s.ball,
      p = s.players[i]
    const gap = distance(b, p)
    if (
      gap > RULES.controlRadius + 15 ||
      (p.orientedTouchReleasePending && gap > RULES.orientedTouchRecontrolRadius)
    ) {
      s.lastTechnicalError = { team: p.team, playerId: p.id, at: s.elapsed, type: 'heavy_touch' }
      clearPossession(s)
      return
    }
    p.orientedTouchReleasePending = false
    const speed = Math.hypot(p.vx, p.vy)
    const shielding = p.protectionRemaining > 0
    const fx = shielding ? p.controlX : p.facingX,
      fy = shielding ? p.controlY : p.facingY
    if (p.orientedTouchRemaining > 0) {
      if (p.orientedTouchKick) {
        const power = p.orientedTouchDistance
        b.vx = (p.x + p.orientedTouchX * power - b.x) * 5 + p.vx * 0.48 + (p.cushionX ?? 0)
        b.vy = (p.y + p.orientedTouchY * power - b.y) * 5 + p.vy * 0.48 + (p.cushionY ?? 0)
        p.orientedTouchKick = false
      }
      b.vx *= RULES.orientedTouchBallFriction
      b.vy *= RULES.orientedTouchBallFriction
      return
    }
    if (i === 0 && this.kick?.i !== 0) {
      if (this.sequence) {
        if (this.sequence.step(p, b, tick)) return
        this.sequence = null
        this.feet.reset()
      }
      this.feet.step(p, b, fx, fy, shielding, tick)
      return
    }
    const pace = clamp(speed / 166, 0, 1)
    const ahead = shielding ? 12 : 12 + 9 * pace * pace
    const wallX = b.x < 45 || b.x > 955,
      wallY = b.y < 48 || b.y > 492
    const dx = clamp(p.x + fx * ahead, 42, 958) - b.x,
      dy = clamp(p.y + fy * ahead, 42, 498) - b.y
    const touch = p.dribbleTouchRemaining <= 0 || gap < 9
    if (touch) {
      p.dribbleTouchRemaining =
        RULES.dribbleTouchInterval + 0.045 - 0.085 * pace + (100 - p.ballControl) * 0.0005
      const extra = speed > 15 ? RULES.dribbleTouchBaseSpeed + speed * RULES.dribbleTouchSpeedRatio : 0
      b.vx = p.vx + fx * extra + dx * 4
      b.vy = p.vy + fy * extra + dy * 4
    }
    const guide = shielding ? 0.21 : wallX || wallY ? 0.16 : 0.13 - 0.07 * pace
    if (!touch && pace > 0.78 && b.vx * p.vx + b.vy * p.vy < 0) return
    b.vx += (p.vx + dx * 7 - b.vx) * guide
    b.vy += (p.vy + dy * 7 - b.vy) * guide
    b.vx *= 0.992
    b.vy *= 0.992
  }
  private playBall() {
    const s = this.state,
      b = s.ball
    const owner = this.id(b.ownerId)
    if (b.phase !== 'shot') this.bend = 0
    if (this.bend) {
      const theta = this.bend * tick,
        dx = b.vx
      b.vx = dx * Math.cos(theta) - b.vy * Math.sin(theta)
      b.vy = dx * Math.sin(theta) + b.vy * Math.cos(theta)
      this.bend *= 0.978
    }
    if (owner >= 0) this.carry(owner)
    const last = this.id(b.lastTouchId)
    const { hit, ...pos } = this.physics.step(
      b,
      [...s.players, ...s.goalkeepers],
      this.lift,
      this.releaseTime > 0,
    )
    this.ball = pos
    if (this.receivedAt >= 0 && s.tick - this.receivedAt === 9)
      this.measuredGap = distance(s.players[0], b) * scale
    if (Math.abs(pos.x) > 16.115 && Math.abs(pos.z) < 2.23 && pos.y < 2) {
      const team: Team = pos.x > 0 ? 0 : 1
      if (this.session) {
        const scorer = last
        const helper = this.assistedBy
        this.session.goal(
          Math.min(3, Math.floor(s.elapsed / 60) + 1),
          scorer,
          helper >= 0 && helper !== scorer && teamOf(helper) === team ? helper : null,
          team,
        )
      }
      this.lastGoal = team
      this.score[team]++
      s.score[team ? 'away' : 'home']++
      if (team === 0 && last === 0) this.stats.goals++
      if (team === 0 && last > 0 && last < 3 && this.assistedBy === 0) this.stats.assists++
      this.event('goal', last, team)
      this.goalPause = 1.6
      return
    }
    if (hit >= 6) {
      if (b.ownerId) clearPossession(s)
      b.phase = 'free'
      b.targetId = null
      // Punch the ball clear if momentum would leave it stuck under the keeper.
      if (b.vx * (hit === 6 ? 1 : -1) < 120) b.vx = hit === 6 ? 134 : -134
      b.lastTouchId = s.goalkeepers[hit - 6].id
      this.assistedBy = this.passedTo = -1
      this.animate(hit, 'save', 0.56)
      this.event('save', hit)
      return
    }
    if (b.ownerId) {
      if (hit >= 0 && teamOf(hit) !== teamOf(owner)) {
        clearPossession(s)
        this.assistedBy = this.passedTo = -1
        this.releaseTime = 0.075
        return
      } else return
    }
    maybeFlagImprecisePass(s)
    if (b.phase === 'pass' && b.targetId) {
      const target = s.players[this.id(b.targetId)]
      const missed = (target.x - b.x) * b.vx + (target.y - b.y) * b.vy < 0
      if (missed && distance(b, target) > 45) {
        b.phase = 'free'
        b.targetId = null
      }
    }
    if (Math.hypot(b.vx, b.vy) < 8 || (hit >= 0 && b.phase === 'shot')) {
      b.phase = 'free'
      b.targetId = null
    }
    const hero = s.players[0],
      cap = (hero as any).cap
    if (
      cap &&
      pos.y > 0.55 &&
      b.targetId === hero.id &&
      distance(hero, b) < 21 &&
      pos.y < cap.height + 0.45
    ) {
      const t = Math.max(0, this.flight - 0.15),
        rise = Math.max(0, Math.sqrt(19.62 * cap.jump) * t - 4.905 * t * t)
      if (this.flight > 0.15 && rise > 0.015 && Math.abs(pos.y - cap.height - rise) < 0.28) {
        const head = resolve(
          'header',
          cap,
          { direction: Math.atan2(hero.facingY, hero.facingX), incoming: Math.hypot(pos.vx, pos.vz) },
          Math.sin(s.tick),
        )
        b.vx = (Math.cos(head.angle) * head.speed) / scale
        b.vy = (Math.sin(head.angle) * head.speed) / scale
        b.phase = 'shot'
        b.targetId = null
        b.lastTouchId = hero.id
        this.releaseTime = 0.19
        this.aerial = 0.55
        this.lastAction = head
        this.event('shoot', 0)
        this.stats.shots++
        return
      }
      if (pos.y < cap.height * 0.92 && this.flight < 0) {
        Object.assign(b, { height: pos.y })
        this.aerial = -Math.min(4, pos.y * 3)
      } else return
    } else if (pos.y > 0.55) return
    else Object.assign(b, { height: pos.y })
    if (b.phase === 'free' && this.releaseTime > 0 && hit < 0) return
    const receiver = interceptOrReceive(s)
    if (!receiver) return
    const id = this.id(receiver.id)
    const opponent = last >= 0 && teamOf(last) !== teamOf(id)
    this.assistedBy = this.passedTo === id && !opponent ? last : -1
    this.passedTo = -1
    if (!id) {
      this.lastTouch = (receiver as any).touchResult
      if (this.lastTouch) {
        this.receivedAt = s.tick
        this.measuredGap = null
      }
      Object.assign(this.players[0], { surface: this.lastTouch?.surface })
    }
    this.animate(id, 'control', (receiver as any).touchResult?.recovery ?? 0.26)
    this.event(opponent ? 'interception' : 'touch', id)
    if (id === 0) {
      this.stats.touches++
      if (opponent) this.stats.interceptions++
    }
  }
}
