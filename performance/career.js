import { commitPlayerResult } from '../domain/match/simulatedMatchSystem.js'
import { deriveGoalSummary, assertCanonicalGoalEvents } from '../domain/match/goalEventResolver.js'
import { simulate } from './simulation.js'
import { clamp, preset } from './engine.js'
// Use this only for an uncommitted fixture, never for a training drill.
export function commitMatch(player, result, options = {}) {
  const matchId = String(result.matchId ?? '').trim()
  if (!matchId) throw Error('matchId requis')
  if (!result.playerPlayed || !(result.minutesPlayed > 0) || !Number.isFinite(result.rating))
    throw Error('Apparition invalide')
  if (!Array.isArray(result.goalEvents)) throw Error('Chronologie requise')
  assertCanonicalGoalEvents(result.goalEvents, { matchId })
  const summary = deriveGoalSummary(result.goalEvents, { home: result.home, playerId: player.id })
  return commitPlayerResult(player, { ...result, ...summary, matchId }, { ...options, matchId })
}
export function fixtureResult(player, fixture, { seed = 481, others, format = 11 } = {}) {
  if (!fixture?.id) throw Error('Identifiant de rencontre requis')
  const home = fixture.home ?? fixture.venue !== 'Extérieur'
  const opponents =
    others ??
    Array.from({ length: format * 2 - 1 }, (_, i) => {
      const p = preset(['STREET', 'CENTRE_FORMATION', 'CLUB_AMATEUR', 'ATHLETE', 'FUTSAL'][i % 5])
      const level = i >= format - 1 ? fixture.opponentStrength : fixture.teamStrength
      if (Number.isFinite(level))
        for (const k in p.attributes) p.attributes[k] = clamp(p.attributes[k] + level - 45, 1, 99)
      return p
    })
  const result = simulate(player, { seed, matchId: String(fixture.id), format, others: opponents })
  const summary = deriveGoalSummary(result.goalEvents, { home, playerId: player.id })
  return {
    ...result,
    ...summary,
    home,
    fixture,
    interactive: false,
    cleanSheet: player.position === 'GB' && !summary.opponentGoals,
  }
}
