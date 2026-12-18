/** Future RPG boundary. Build on a stat revision, not on a frame.
 * Intentionally not applied to the Lab's current handling or player balancing. */
export type FootballPaceStats={vitesse:number;acceleration:number}
export type FootballPaceProfile={speedFactor:number;accelerationFactor:number}
export function makeFootballPaceProfile({vitesse,acceleration}:FootballPaceStats):FootballPaceProfile {
 const normal=(n:number)=>Math.max(1,Math.min(99,Number.isFinite(n)?n:50))
 // Neutral at 50. Independent factors: quick startup is not top speed.
 return {speedFactor:1+(normal(vitesse)-50)*.004,
  accelerationFactor:1+(normal(acceleration)-50)*.006}
}
