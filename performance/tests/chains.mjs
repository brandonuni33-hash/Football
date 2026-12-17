import { createMatch } from '../game/src/sim.ts'
import { preset } from '../engine.js'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const rows = []
for (const [title, pass, actions] of [
  [
    'run-control-sprint',
    true,
    [
      [11, { x: 1 }],
      [19, { x: 0.7, z: 0.4 }],
      [45, { x: 1, sprint: true }],
    ],
  ],
  [
    'sprint-brake-turn',
    false,
    [
      [48, { x: 1, sprint: true }],
      [13, { brake: true }],
      [80, { x: -1 }],
    ],
  ],
  [
    'carry-feint-cut',
    false,
    [
      [12, { x: 0.55 }],
      [1, { feint: true, x: 0.6 }],
      [22, { z: -0.8 }],
    ],
  ],
  [
    'control-pass',
    true,
    [
      [24, { x: 0.5 }],
      [1, { pass: true, x: 1 }],
      [28, {}],
    ],
  ],
  [
    'dribble-shoot',
    false,
    [
      [18, { x: 1 }],
      [1, { x: 1, shoot: true }],
      [40, { x: 0.7 }],
    ],
  ],
  [
    'shield-pivot-sprint',
    false,
    [
      [16, { x: 0.1, shield: true }],
      [14, { z: -0.8, shield: true }],
      [39, { z: -1, sprint: true }],
    ],
  ],
  [
    'defence-tackle-recover',
    true,
    [
      [1, { brake: true }],
      [1, { tackle: true, brake: true }],
      [25, { brake: true }],
      [40, { x: -1 }],
    ],
  ],
  [
    'jump-land-run',
    true,
    [
      [1, { jump: true }],
      [56, {}],
      [30, { x: 1 }],
    ],
  ],
]) {
  const m = await createMatch()
  m.profiles = [preset()]
  m.drill(pass, title === 'jump-land-run' ? 7.8 : 0, title === 'defence-tackle-recover')
  if (title === 'carry-feint-cut') m.skill = 'cut'
  const events = [],
    states = [],
    speeds = []
  for (const [ticks, cmd] of actions) {
    for (let i = 0; i < ticks; i++) {
      m.step(1 / 60, { x: 0, z: 0, ...cmd })
      events.push(...m.events.filter((e) => !e.player).map((e) => e.type))
      const p = m.players[0]
      const state = m.flight >= 0 ? 'jump' : p.action
      if (states.at(-1) !== state) states.push(state)
      assert(Number.isFinite(p.x + p.z + m.ball.x + m.ball.z))
    }
    speeds.push(+Math.hypot(m.players[0].vx, m.players[0].vz).toFixed(2))
  }
  rows.push({ title, events, states, speeds })
  m.dispose()
}
console.table(rows)
writeFileSync('tests/chains.json', JSON.stringify(rows, null, 2))
for (const [i, required] of [
  ['control', 'dribble'],
  ['brake', 'turn'],
  ['feint'],
  ['control', 'pass'],
  ['dribble', 'shoot'],
  ['shield', 'dribble'],
  ['brake', 'tackle', 'run'],
  ['jump', 'run'],
].entries()) {
  let j = -1
  for (const state of required) {
    j = rows[i].states.indexOf(state, j + 1)
    assert(j >= 0, rows[i].title + ' ' + state)
  }
}
