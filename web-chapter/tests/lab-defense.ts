import test from 'node:test'
import assert from 'node:assert/strict'
import {LabDefense, interceptionLane, type DefenseInput, type DefensePlayer, type DefenseBall} from '../src/lab-defense'

const player: DefensePlayer = {x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1}
const ball: DefenseBall = {x: 0, z: .40, y: .115, vx: 0, vy: 0, vz: 0}
const dt = 1 / 120
const neutral: DefenseInput = {x: 0, z: 0}
const samples = (d: LabDefense, n: number, i = neutral, p = player, b = ball) =>
  Array.from({length: n}, () => d.sample(dt, i, p, b))

test('crab strafes while facing the tracked attacker and moves backwards slower', () => {
  const d = new LabDefense()
  const west = d.sample(dt, {x: -1, z: 0, jockey: true}, player, ball)
  assert.equal(west.action, 'jockey'); assert.equal(west.facingZ, 1); assert(west.vx < -2)
  assert(Math.abs(west.vz) < 1e-8)
  const backwards = d.sample(dt, {x: 0, z: -1, jockey: true}, player, ball)
  const forwards = d.sample(dt, {x: 0, z: 1, jockey: true}, player, ball)
  assert(backwards.vz < 0 && Math.abs(backwards.vz) < forwards.vz)
  const tracking = d.sample(dt, {x: 0, z: 1, jockey: true, focusX: 2, focusZ: 0}, player, ball)
  assert.equal(tracking.facingX, 1); assert(tracking.vz > 2)
  assert.equal(tracking.contact, null)
})

test('standing tackle requests a contact only in its active window and only once after acknowledgement', () => {
  const d = new LabDefense()
  const opening = d.sample(dt, {...neutral, tackle: 'stand'}, player, ball)
  assert.equal(opening.phase, 'windup'); assert.equal(opening.contact, null)
  const active = samples(d, 9).at(-1)!
  assert.equal(active.phase, 'active'); assert.equal(active.contact?.kind, 'stand')
  assert((active.contact?.vz ?? 0) > 3)
  d.acknowledgeContact()
  assert.equal(d.sample(dt, neutral, player, ball).contact, null)
  const tail = samples(d, 62)
  assert(tail.some(f => f.phase === 'recovery'))
  assert(tail.some(f => f.phase === 'ready'))
  assert(tail.every(f => f.contact === null))
})

test('slide has longer recovery and can reach a low ball that a stand misses', () => {
  const far = {...ball, z: .88}
  const standing = new LabDefense()
  const sliding = new LabDefense()
  standing.sample(dt, {...neutral, tackle: 'stand'}, player, far)
  sliding.sample(dt, {...neutral, tackle: 'slide'}, player, far)
  const a = samples(standing, 110, neutral, player, far)
  const b = samples(sliding, 110, neutral, player, far)
  assert(a.every(f => f.contact === null))
  assert(b.some(f => f.contact?.kind === 'slide'))
  assert(b.filter(f => f.phase === 'recovery').length > a.filter(f => f.phase === 'recovery').length)
  assert(Math.max(...b.map(x => x.vz)) > Math.max(...a.map(x => x.vz)))
})

test('no football contact proposal behind, high above the foot or out sideways', () => {
  for (const b of [{...ball, z: -.3}, {...ball, y: .7}, {...ball, x: .8}]) {
    const d = new LabDefense()
    d.sample(dt, {...neutral, tackle: 'stand'}, player, b)
    assert(samples(d, 48, neutral, player, b).every(x => x.contact === null))
  }
})

test('a held tackle is not retriggered after recovery, but release + new press works', () => {
  const d = new LabDefense(), held: DefenseInput = {...neutral, tackle: 'slide'}
  const a = samples(d, 180, held)
  assert(a.some(f => f.action === 'slide'))
  assert(a.slice(-60).every(f => f.action === 'none'))
  d.sample(dt, neutral, player, ball)
  assert.equal(d.sample(dt, held, player, ball).phase, 'windup')
})

test('incoming low pass in front/side lane can be intercepted; outgoing, wide and high cannot', () => {
  const coming = {...ball, x: .26, z: 1.14, vz: -4.8}
  const d = new LabDefense()
  assert(interceptionLane(player, coming))
  assert.equal(d.sample(dt, neutral, player, coming).action, 'none')
  assert.equal(d.sample(dt, {...neutral, jockey: true}, player, coming).action, 'intercept')
  const near = {...coming, z: .37}
  assert(samples(d, 18, neutral, player, near).some(x => x.contact?.kind === 'intercept'))
  for (const b of [{...coming, vz: 5}, {...coming, x: .91}, {...coming, y: 1.15}, {...coming, z: -1, vz: 5}, ball]) {
    assert.equal(interceptionLane(player, b), null)
  }
  assert.equal(new LabDefense().sample(dt, {...neutral, jockey:true, intercept:false}, player, coming).action, 'jockey')
})
