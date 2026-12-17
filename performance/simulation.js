import { capabilities, bias, exert, resolve, seeded, clamp, preset } from './engine.js'
import { appendGoalEvent, deriveGoalSummary } from '../domain/match/goalEventResolver.js'
export function eventSession(matchId, roster, n = 3) {
  const playerId = String(roster[0].id ?? 'stp-0')
  const session = { id: matchId, home: true, playerId, goalEvents: [] }
  const actor = (i) => ({
    id: String(roster[i]?.id ?? 'stp-' + i),
    actorType: i === 0 ? 'PLAYER' : i < n ? 'TEAMMATE' : 'OPPONENT',
    displayName: roster[i]?.firstname ?? roster[i]?.name ?? 'N° ' + (i + 1),
  })
  function goal(minute, i, assist = null, team = i < n ? 0 : 1) {
    if (i < 0 || Number(i >= n) !== team)
      return appendGoalEvent(session, {
        minute,
        teamSide: team === 0 ? 'PLAYER_TEAM' : 'OPPONENT',
        scorer: {
          actorType: team === 0 ? 'TEAMMATE' : 'OPPONENT',
          id: 'csc-' + i,
          displayName: i < 0 ? 'CSC' : actor(i).displayName + ' (CSC)',
        },
        source: { type: 'OWN_GOAL', actorId: i < 0 ? null : actor(i).id },
      })
    return appendGoalEvent(session, {
      minute,
      teamSide: i < n ? 'PLAYER_TEAM' : 'OPPONENT',
      scorer: actor(i),
      assist: assist == null ? null : actor(assist),
      source: { type: 'STP_PERFORMANCE' },
      playerContribution: i === 0 ? 'GOAL' : assist === 0 ? 'ASSIST' : 'NONE',
    })
  }
  function summary() {
    return deriveGoalSummary(session.goalEvents, { playerId })
  }
  return { session, goal, summary }
}
// Compressed possessions, not a calendar or a replacement for the season simulator.
export function simulate(player, { seed = 42, matchId = 'lab-' + seed, format = 3, others = [] } = {}) {
  if (![3, 11].includes(format)) throw Error('format')
  const n = format,
    small = n === 3,
    r = seeded(seed),
    noise = () => r() - r(),
    minutes = small ? 3 : 90
  const list = Array.from({ length: 2 * n }, (_, i) =>
    i === 0
      ? player
      : (others[i - 1] ?? preset(['CLUB_AMATEUR', 'FUTSAL', 'CENTRE_FORMATION', 'STREET', 'ATHLETE'][i % 5])),
  )
  const { goal, session, summary } = eventSession(matchId, list, n),
    work = list.map(() => 0),
    events = []
  const keeper = player.position === 'GB'
  let i = keeper ? 1 : 0,
    zone = 0.29,
    assist = null
  const steps = small ? 36 : 630,
    dt = (60 * minutes) / steps
  for (let j = 0; j < steps; j++) {
    const minute = 1 + Math.floor((j * minutes) / steps),
      team = Number(i >= n)
    let defender = (1 - team) * n + Math.floor(r() * n),
      other = team * n + ((i + 1 + Math.floor(r() * (n - 1))) % n)
    if (keeper) {
      if (!other) other = i === 1 ? 2 : 1
      if (!defender) defender = 1
    }
    const c = capabilities(list[i], work[i]),
      d = capabilities(list[defender], work[defender])
    const press = clamp(r() * 0.73 + 0.4 * d.a.placement - 0.24 * c.a.vision),
      space = 0.25 + r() * 3.5
    const ctx = {
      speed: c.speed * r() * 0.83,
      pressure: press,
      support: r() * 0.6 + 0.4,
      space,
      angle: noise() * Math.PI,
      stakes: zone,
      foot: r() < 0.24 ? (c.foot === 'L' ? 'R' : 'L') : c.foot,
    }
    const emit = (type, who = i, data = {}) => events.push({ matchId, minute, type, who, ...data })
    const turnover = () => {
      emit('loss')
      i = defender
      zone = clamp((1 - zone) * (small ? 1 : 0.76), 0.12, small ? 0.63 : 0.54)
      assist = null
    }
    for (const k of [i, defender]) {
      const cap = k === i ? c : d
      work[k] = clamp(work[k] + dt * exert(cap, cap.speed * (0.37 + 0.49 * r()), 1) * (small ? 1 : 0.32))
      emit('fatigue', k, { value: work[k] })
    }
    const opts = { pass: 0.54 + 0.13 * press, dribble: 0.44 + 0.05 * space, shoot: zone * 1.7 - 0.64 }
    const diff = (session.score?.home ?? 0) - (session.score?.away ?? 0)
    const ranked = Object.keys(opts).map((type) => [
      type,
      opts[type] +
        bias(c, type, { urgent: minute > 0.8 * minutes && (team ? diff > 0 : diff < 0), noise: noise() }) *
          0.025 +
        noise() * 0.36,
    ])
    const choice = ranked.sort((a, b) => b[1] - a[1])[0][0]
    if (choice === 'pass') {
      const distance = (small ? 4 : 7) + r() * (small ? 9 : 26)
      const kick = resolve('pass', c, { ...ctx, distance, laneRisk: press }, noise())
      const intercept = resolve('intercept', d, { incoming: kick.speed }, noise())
      const miss = Math.abs(Math.tan(kick.error) * distance)
      const ok = miss < (small ? 0.59 : 1.88) + 0.24 * space - press * intercept.reach * 0.8
      emit('pass', i, { to: other, ok, miss })
      if (!ok) {
        emit('interception', defender)
        turnover()
        continue
      }
      assist = i
      i = other
      const touch = resolve(
        'control',
        capabilities(list[i], work[i]),
        { pressure: press, incoming: kick.speed, angle: ctx.angle },
        noise(),
      )
      emit('control', i, { distance: touch.touch })
      if (touch.touch > space * 0.36 + 0.73 + (0.5 - intercept.quality) * 0.22) {
        turnover()
        continue
      }
      zone = clamp(
        zone + (small ? 0.09 : 0.012) + (small ? 0.14 : 0.042) * c.a.vision + noise() * (small ? 0.24 : 0.12),
        0.08,
        1,
      )
    } else if (choice === 'dribble') {
      const carry = resolve('dribble', c, ctx, noise())
      const hit = resolve(
        'tackle',
        d,
        { input: r(), angle: ctx.angle, incoming: ctx.speed, speed: d.speed * r() },
        noise(),
      )
      const margin =
        carry.quality -
        hit.quality +
        (c.accel - d.accel) * 0.032 +
        (c.speed - d.speed) * 0.022 +
        noise() * 0.65
      emit('duel')
      emit('dribble', i, { ok: margin > 0 })
      emit('tackle', defender, { ok: margin <= 0 && hit.foul < 0.68 })
      if (hit.foul >= 0.68) {
        emit('foul', defender)
        assist = null
        continue
      }
      if (margin <= 0) {
        turnover()
        continue
      }
      assist = null
      zone = clamp(zone + (small ? 0.19 : 0.035) + (small ? 0.12 : 0.033) * c.a.acceleration)
    } else {
      const distance = (small ? 3 : 6) + (1 - zone) * (small ? 16 : 25),
        width = small ? 2.23 : 3.66
      const shot = resolve('shoot', c, { ...ctx, distance }, noise())
      const aim = width * (0.36 + r() * 0.58) + Math.tan(shot.error) * distance
      const goalie = keeper && team === 1 ? capabilities(player, work[0]) : d
      const cover =
        (small ? 0.84 : 0.89) +
        (distance / shot.speed) *
          (2.5 +
            1.8 *
              (keeper && team === 1 ? 0.55 * goalie.a.defense + 0.45 * goalie.a.placement : d.a.placement)) +
        noise() * 1.08
      emit('chance')
      emit('shot', i, { speed: shot.speed, aim, onTarget: Math.abs(aim) < width })
      if (Math.abs(aim) < width && Math.abs(aim) > cover) emit('goal', i, { id: goal(minute, i, assist).id })
      else
        emit(
          Math.abs(aim) < width ? 'save' : 'miss',
          Math.abs(aim) < width ? (keeper && team === 1 ? 0 : defender) : i,
        )
      i = defender
      zone = 0.16
      assist = null
    }
  }
  const stats = list.map(() => ({}))
  for (const { who, type, ok } of events) {
    const st = stats[who]
    st[type] = (st[type] ?? 0) + 1
    if (ok) st[type + 'Ok'] = (st[type + 'Ok'] ?? 0) + 1
  }
  const total = summary(),
    s = stats[0]
  const involvement =
    (s.passOk || 0) * 0.05 + (s.dribbleOk || 0) * 0.11 + (s.tackleOk || 0) * 0.13 - (s.loss || 0) * 0.15
  const rating = keeper
    ? clamp(6.3 + 0.21 * (s.save || 0) - 0.46 * total.opponentGoals, 1, 10)
    : clamp(
        6 + total.goals * 0.85 + total.assists * 0.52 + 1.65 * Math.tanh(involvement / (small ? 1.65 : 5.7)),
        1,
        10,
      )
  return {
    matchId,
    home: true,
    ...total,
    started: true,
    passes: s.pass || 0,
    successfulPasses: s.passOk || 0,
    tackles: s.tackleOk || 0,
    shots: s.shot || 0,
    shotsOnTarget: events.filter((e) => e.type === 'shot' && e.who === 0 && e.onTarget).length,
    duels: s.duel || 0,
    duelsWon: s.dribbleOk || 0,
    interceptions: s.interception || 0,
    minutesPlayed: minutes,
    playerPlayed: true,
    rating,
    events,
    stats,
    goalEvents: session.goalEvents,
    work,
  }
}
