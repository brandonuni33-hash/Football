import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createPlayer } from '../../domain/player/playerSystem.js'
import { commitMatch, fixtureResult } from '../career.js'
import { seeded } from '../engine.js'
import { createMatch } from '../game/src/sim.ts'

// Replay one real career across both engines, without activating the calendar.
const originalRandom = Math.random
const out = {}
try {
  Math.random = seeded(481)
  const player = createPlayer({origin: 'STREET', position: 'MC'})
  const start = structuredClone(player)
  for (let j = 0; j < 24; j++) {
    const row = { matchId: 'transfer-'+j, home: true, goalEvents: [], playerPlayed: true, started: true, minutesPlayed: 90, rating: 9.2 }
    const progress = commitMatch(player, row, {focusAttribute: 'passe'})
    assert(progress.applied)
    assert.equal(commitMatch(player, row).reason, 'duplicate-match')
  }
  assert.equal(player.stats.matchesPlayed, 24)
  assert(player.attributes.passe > start.attributes.passe)
  for (const [label,p] of [['before',start],['after',player]]) {
    const match = await createMatch()
    match.profiles = [p]
    match.drill(false)
    for (let f=0;f<18;f++) match.step(1/60,{x:0,z:0,pass:f===0})
    assert.equal(match.lastAction.kind,'pass')
    const liveError = Math.abs(match.lastAction.error)
    match.dispose()
    let meanError = 0
    // First pass only, to avoid conditioning on later possession changes.
    let pairs = 0
    for (let seed=481;seed<561;seed++) {
      const row = fixtureResult(p,{id:'comparison-'+seed},{format:3,seed})
      const event = row.events.find(e=>e.type==='pass'||e.type==='dribble'||e.type==='shot')
      if (event?.type==='pass' && event.who===0) {
        pairs++
        meanError += event.miss
      }
    }
    assert(pairs>0)
    out[label]={passe:p.attributes.passe,liveError,passes:pairs,meanMiss:meanError/pairs}
  }
  assert(out.before.liveError>out.after.liveError)
  assert(out.before.meanMiss>out.after.meanMiss)
  writeFileSync('tests/transfer.json',JSON.stringify(out,null,2)+'\n')
  console.log(out)
} finally {
  Math.random=originalRandom
}
