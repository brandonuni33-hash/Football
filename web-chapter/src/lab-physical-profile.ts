/** RPG boundary. Build on a stat revision, not on a frame. */
export type FootballPaceStats={vitesse:number;acceleration:number;dribble?:number;controle?:number;endurance?:number}
export type FootballPaceProfile={speedFactor:number;accelerationFactor:number;dribble:number;controle:number;enduranceFactor:number}
export function makeFootballPaceProfile({vitesse,acceleration,dribble,controle,endurance}:FootballPaceStats):FootballPaceProfile{
 const normal=(n:number|undefined,fallback=50)=>Math.max(1,Math.min(99,typeof n==='number'&&Number.isFinite(n)?n:fallback))
 return {speedFactor:1+(normal(vitesse)-50)*.004,
  accelerationFactor:1+(normal(acceleration)-50)*.006,
  dribble:normal(dribble,64)/100,controle:normal(controle,64)/100,
  enduranceFactor:1+(normal(endurance)-50)*.009}
}
