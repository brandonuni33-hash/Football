import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import {
  capabilities as caps,
  football,
  mental,
  preset,
  resolve,
  seeded,
  bias,
  exert,
  ORIGINS,
} from '../engine.js'
import { commitMatch, fixtureResult } from '../career.js'
import { simulate, eventSession } from '../simulation.js'
import { createPlayer, applyProgression, ensure } from '../../domain/player/playerSystem.js'
import { PotentialSystem } from '../../domain/player/potentialSystem.js'
import { assertCanonicalGoalEvents } from '../../domain/match/goalEventResolver.js'
import { createMatch } from '../game/src/sim.ts'
const levels = [20, 40, 60, 80, 95],
  seed = 481,
  report = { seed, levels }
const rnd = (x) => Number(x.toFixed(5))
function summary(xs) {
  const mean = xs.reduce((a, b) => a + b) / xs.length
  return {
    n: xs.length,
    mean: rnd(mean),
    variance: rnd(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length),
    min: rnd(Math.min(...xs)),
    max: rnd(Math.max(...xs)),
  }
}
function steady(n = 40) {
  const p = preset('CLUB_AMATEUR')
  for (const k of football) p.attributes[k] = n
  for (const k of mental) p.mental[k] = n
  return p
}
const x = { pressure: 0.72, incoming: 13, support: 0.64, angle: 1.75, stakes: 0.8, speed: 3.2, distance: 17 }
const effect = {
  vitesse: (c) => c.speed,
  acceleration: (c) => c.accel,
  endurance: (c) => c.fatigueRate,
  puissance: (c) => resolve('shoot', c, x).speed,
  finition: (c) => resolve('shoot', c, x).quality,
  tir: (c) => resolve('shoot', c, x).spread,
  passe: (c) => resolve('pass', c, x).spread,
  controle: (c) => resolve('control', c, x, 0.6).touch,
  dribble: (c) => resolve('dribble', c, x).quality,
  vision: (c) => resolve('pass', c, x).quality,
  placement: (c) => resolve('intercept', c, x).quality,
  defense: (c) => c.reach,
  concentration: (c) => resolve('pass', c, x).spread,
  sangFroid: (c) => resolve('shoot', c, x).quality,
  decision: (c) => bias(c, 'pass', { noise: 1 }),
  regularite: (c) => resolve('shoot', c, x).spread,
  resistancePression: (c) => resolve('control', c, x).quality,
}
report.sensitivity = {}
for (const key of [...football, ...mental]) {
  const arr = levels.map((n) => {
    const p = steady()
    ;(football.includes(key) ? p.attributes : p.mental)[key] = n
    return effect[key](caps(p))
  })
  for (let i = 1; i < arr.length; i++) assert((arr[i] - arr[i - 1]) * (arr[4] - arr[0]) > 0, key)
  report.sensitivity[key] = arr.map(rnd)
}
assert.equal(Object.keys(ORIGINS).length, 7)
for (const name of Object.keys(ORIGINS))
  for (const k of football) assert.equal(preset(name).attributes[k], 40 + ORIGINS[name].d[k])
const a = steady(),
  b = steady()
b.mental.decision = 99
b.potential = 95
b.age = 32
b.hidden.consistency = 1
for (const k of ['shoot', 'pass', 'dribble', 'intercept', 'tackle', 'shield', 'control', 'header'])
  assert.deepEqual(resolve(k, caps(a), x, 0.56), resolve(k, caps(b), x, 0.56))
assert(caps(preset('Fatigué')).speed < caps(preset('Confirmé')).speed)
assert(caps(preset('Puissant')).firm > caps(steady()).firm)
assert(exert(caps(a), 6, 1) > exert(caps(a), 0, 1))
report.distributions = levels.map((n) => {
  const c = caps(steady(n)),
    r = seeded(seed)
  const touches = [],
    errors = [],
    success = [],
    shots = []
  for (let j = 0; j < 3000; j++) {
    const ctx = {
      ...x,
      pressure: r(),
      incoming: 5 + 16 * r(),
      angle: r() * Math.PI,
      support: r(),
      speed: r() * 6,
      distance: 5 + 20 * r(),
      foot: r() < 0.25 ? 'L' : 'R',
    }
    const z = r() - r(),
      touch = resolve('control', c, ctx, z),
      pass = resolve('pass', c, ctx, z),
      shot = resolve('shoot', c, ctx, z)
    touches.push(touch.touch)
    shots.push(shot.speed)
    errors.push(Math.abs(pass.error))
    success.push(+(Math.abs(Math.tan(pass.error) * ctx.distance) < 1.1))
    assert(shot.speed <= 33 && shot.speed > 0 && Number.isFinite(touch.touch))
  }
  return {
    level: n,
    touch: summary(touches),
    shot: summary(shots),
    passError: summary(errors),
    passCorridor: summary(success),
  }
})
report.matches = []
for (const format of [3, 11])
  for (const profile of ['Jeune débutant', 'Confirmé', 'Élite', 'Fatigué']) {
    const p = preset(profile),
      goals = [],
      shots = [],
      scored = [],
      rating = [],
      loss = []
    for (let j = 0; j < 160; j++) {
      const m = simulate(p, { seed: seed + j, format })
      if (!j) assert.deepEqual(m, simulate(p, { seed, format }))
      assertCanonicalGoalEvents(m.goalEvents, { matchId: m.matchId })
      const get = (type) => m.events.filter((e) => e.type === type).length
      assert.equal(get('goal'), m.teamGoals + m.opponentGoals)
      assert(get('shot') >= get('goal'))
      for (const k of ['shot', 'pass', 'loss', 'interception', 'duel', 'control', 'tackle', 'foul'])
        assert.equal(
          m.stats.reduce((s, v) => s + (v[k] || 0), 0),
          get(k),
        )
      assert(m.events.every((e) => e.matchId === m.matchId))
      goals.push(get('goal'))
      shots.push(get('shot'))
      scored.push(m.goals)
      rating.push(m.rating)
      loss.push(m.stats[0].loss ?? 0)
    }
    report.matches.push({
      format,
      profile,
      goals: summary(goals),
      shots: summary(shots),
      individual: summary(scored),
      rating: summary(rating),
      loss: summary(loss),
    })
  }
report.roles = {}
for (const position of ['BU', 'MC', 'DC', 'GB']) {
  const p = { ...steady(60), position }
  report.roles[position] = summary(
    Array.from({ length: 100 }, (_, j) => simulate(p, { seed: seed + j }).rating),
  )
}
const sess = eventSession('own', [{ firstname: 'U15', id: 10 }, ...Array(5).fill({})])
sess.goal(1, 0, 1)
sess.goal(2, 2, 0)
sess.goal(2, 0, null, 1)
assert.equal(sess.summary().assists, 1)
assert.equal(sess.summary().goals, 1)
assert.equal(sess.summary().opponentGoals, 1)
const old = Math.random
try {
  Math.random = seeded(seed)
  report.career = []
  for (const [rating, focus] of [
    [7.2, 'controle'],
    [9.5, 'controle'],
    [6, 'passe'],
    [5, 'tir'],
    [9, 'vitesse'],
    [9, 'passe'],
  ]) {
    const p = createPlayer({ origin: 'STREET' })
    p.potential = p.potentialProfile.current = 78
    const base = structuredClone(p)
    for (let i = 0; i < 24; i++) {
      const m = {
        matchId: 'season-' + i,
        goalEvents: [],
        rating,
        minutesPlayed: 90,
        playerPlayed: true,
        started: true,
      }
      const r = commitMatch(p, m, { focusAttribute: focus })
      assert(
        r.applied &&
          r.chapterMatch === (i % 6) + 1 &&
          r.chapterAttributeGain <= 2 &&
          r.chapterOverallGain <= 1,
      )
      const check = JSON.stringify(p)
      assert.equal(commitMatch(p, m).reason, 'duplicate-match')
      assert.equal(JSON.stringify(p), check)
      assert.equal(p.potentialProfile.seasonPerformance.matches, i + 1)
    }
    const season = PotentialSystem.finalizeSeason(p)
    if (rating === 5) assert.equal(season.change, -1)
    if (rating === 6) assert.equal(season.change, 0)
    if (rating > 7) assert(p.attributes[focus] > base.attributes[focus])
    const measure = (v) => [
      caps(v).speed,
      resolve('control', caps(v), x, 0.6).touch,
      resolve('pass', caps(v), x, 0.6).spread,
    ]
    report.career.push({
      rating,
      focus,
      gain: p.attributes[focus] - base.attributes[focus],
      potential: season.after,
      before: measure(base),
      after: measure(p),
    })
  }
  const real = createPlayer({ origin: 'FUTSAL' }),
    row = fixtureResult(real, { id: 'away', home: false, opponentStrength: 61 })
  assert.equal(row.score.away, row.teamGoals)
  assert(commitMatch(real, row).applied)
  assert.equal(commitMatch(real, row).reason, 'duplicate-match')
  assert.equal(real.stats.matchesPlayed, 1)
  const v = createPlayer({ age: 30 }),
    baseline = caps(v).speed
  for (let i = 0; i < 12; i++) applyProgression(v, { ageTick: true, type: 'match', rating: 0 })
  assert.equal(v.age, 42)
  assert(caps(v).speed < baseline)
  report.decline = [baseline, caps(v).speed]
  assert.throws(() => commitMatch(v, { goalEvents: [] }), /matchId/)
  const legacy = ensure({ ...steady(), mental: 50 })
  assert.equal(legacy.mental.decision, 50)
} finally {
  Math.random = old
}
const make = async (p) => {
  const m = await createMatch()
  m.profiles = [p, ...['FUTSAL', 'CENTRE_FORMATION', 'STREET', 'ATHLETE', 'CLUB_AMATEUR'].map(preset)]
  m.beginSession('test', p)
  return m
}
report.live = []
for (const n of levels) {
  const p = steady(),
    m = await make(p)
  p.attributes.controle = n
  m.drill()
  let pos = -1,
    frame = 0,
    distance = 0
  for (let j = 0; j < 50; j++) {
    m.step(1 / 60, { x: 1, z: 0 })
    if (m.lastTouch && pos === -1) pos = j
    if (j === pos + 9) {
      const h = m.players[0]
      distance = Math.hypot(m.ball.x - h.x, m.ball.z - h.z)
    }
  }
  assert(pos > 0 && m.lastTouch && distance > 0)
  const target = m.lastTouch.touch
  m.drill(false)
  p.attributes.puissance = n
  for (let i = 0; i < 20; i++) {
    m.step(1 / 60, { x: 0, z: 0, shoot: i === 0 })
    if (m.lastAction) {
      frame = i + 1
      break
    }
  }
  assert(frame && m.lastAction.kind === 'shoot')
  const shot = Math.hypot(m.ball.vx, m.ball.vz)
  m.dispose()
  const q = steady()
  q.attributes.vitesse = n
  q.attributes.acceleration = n
  const run = await make(q)
  run.drill(false)
  let top = 0,
    half = 0
  for (let i = 0; i < 105; i++) {
    run.step(1 / 60, { x: 0, z: -1, sprint: true })
    const v = Math.hypot(run.players[0].vx, run.players[0].vz)
    if (i === 29) half = v
    top = Math.max(top, v)
  }
  run.dispose()
  report.live.push({ n, impactTick: pos, gap150ms: distance, target, shot, half, top })
}
for (const k of ['shot', 'top', 'half']) assert(report.live[4][k] > report.live[0][k], k)
assert(report.live[4].gap150ms < report.live[0].gap150ms)
report.receives = []
for (const [loft, expected] of [
  [0, 'outside'],
  [4, 'thigh'],
  [5.55, 'chest'],
  [7.8, 'header'],
]) {
  const m = await make(preset())
  m.drill(true, loft)
  for (let j = 0; j < 35; j++) m.step(1 / 60, { x: 0.6, z: 0.4, jump: j === 0 && loft > 7 })
  assert.equal(m.lastAction?.kind ?? m.lastTouch?.surface, expected)
  report.receives.push(expected)
  m.dispose()
}
const m = await make(preset())
for (let i = 0; i < 10800 && !m.finished; i++) {
  const theta = (Math.round(i / 65) * Math.PI) / 4
  m.step(1 / 60, {
    x: Math.cos(theta),
    z: Math.sin(theta),
    sprint: i % 250 < 120,
    brake: i % 250 > 210,
    tackle: i % 180 === 0,
    pass: i % 225 === 0,
    shoot: i % 317 === 0,
    feint: i % 110 === 0,
    shield: i % 430 > 390,
  })
  assert(m.players.every((p) => Number.isFinite(p.x + p.z + p.vx + p.vz)))
  assert(m.players.filter((p) => p.hasBall).length <= 1)
}
const result = m.result()
assert.deepEqual([result.teamGoals, result.opponentGoals], m.score)
report.continuous = { seconds: m.elapsed, events: m.history.length, score: m.score }
m.dispose()
writeFileSync('tests/results.json', JSON.stringify(report, null, 2) + '\n')
console.table(report.live)
console.table(
  report.matches.map((a) => [
    a.format,
    a.profile,
    a.goals.mean,
    a.shots.mean,
    a.individual.mean,
    a.rating.mean,
  ]),
)
console.log('PASS', report.continuous)
assert.equal(caps({ ...steady(), fitness: 70, morale: 25, potentialProfile: {} }).morale, 0.25)
for (const skill of ['double', 'drag', 'cut', 'roll']) {
  for (const foot of ['L', 'R']) {
    const p = preset()
    p.foot = foot
    const game = await make(p)
    game.setFoot(foot === 'L')
    game.drill(false)
    game.skill = skill
    const contacts = []
    for (let j = 0; j < 27; j++) {
      game.step(1 / 60, { x: 0.2, z: 0, feint: j === 1 })
      const boot = game.players[0].boot
      if (boot && boot.age >= 0 && boot.age < 0.017) contacts.push(boot.surface)
    }
    assert.equal(contacts[0], skill === 'double' ? 'inside' : skill === 'cut' ? 'outside' : 'sole')
    if (skill === 'double') assert.equal(contacts[1], 'inside')
    assert.equal(game.owner, 0)
    game.dispose()
  }
}
