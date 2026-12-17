// SI units, radians, normalized context. No read of overall, potential or career RNG.
import {
  FOOTBALL_ATTRIBUTES as football,
  MENTAL_ATTRIBUTES as mental,
  ORIGINS,
} from '../domain/player/playerSystem.js'
export { football, mental, ORIGINS }
export const clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(h, Number.isFinite(+v) ? +v : l))
export function seeded(seed = 1) {
  let s = seed >>> 0
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}
const scenarios = {
  'Jeune débutant': [14, 35, {}],
  'Jeune technique': [15, 44, { controle: 73, dribble: 76, passe: 67, puissance: 35 }],
  Explosif: [17, 53, { vitesse: 85, acceleration: 91, controle: 43 }],
  Puissant: [20, 58, { puissance: 90, tir: 74, vitesse: 56 }],
  Confirmé: [23, 69, {}],
  Élite: [26, 89, {}],
  Vétéran: [35, 78, { placement: 92, vision: 90, acceleration: 43, vitesse: 48, endurance: 58 }],
  Fatigué: [23, 69, {}],
}
export const profiles = [...Object.keys(scenarios), ...Object.keys(ORIGINS)]
export function preset(name = 'STREET') {
  const [age, v, edit] = scenarios[name] ?? [14, 40, {}],
    origin = ORIGINS[name] ? name : 'CLUB_AMATEUR'
  return {
    age,
    origin,
    foot: 'R',
    height: age < 16 ? 165 : 178,
    mass: age < 16 ? 54 : name === 'Puissant' ? 83 : 72,
    position: 'BU',
    attributes: Object.fromEntries(football.map((k) => [k, edit[k] ?? v + (ORIGINS[name]?.d[k] ?? 0)])),
    mental: Object.fromEntries(mental.map((k) => [k, v])),
    hidden: { consistency: 12, bigMatchPlayer: 12, injuryProneness: 8 },
    fitness: 1,
    fatigue: name === 'Fatigué' ? 0.84 : 0,
    morale: 0.65,
    pressure: 0,
  }
}
export const curve = (v) => {
  const x = (clamp(v, 1, 99) - 1) / 98
  return x * (1.32 - 0.32 * x)
}
function normalized(p, v, def) {
  if (v == null) return def
  // The career model stores fitness and morale on 0..100. Lab uses fractions.
  return clamp(p.potentialProfile || v > 1 ? v / 100 : v)
}
export function capabilities(p, work = 0) {
  const m = p.mental,
    h = p.hidden ?? {},
    a = {}
  for (const k of football) a[k] = curve(p.attributes?.[k] ?? 50)
  for (const k of mental)
    a[k] = curve(
      m?.[k] ?? (typeof m === 'number' ? m : k === 'regularite' ? (h.consistency ?? 12) * 5.5 : 50),
    )
  const load = clamp((p.fatigue ?? 0) + work + 0.55 * (1 - normalized(p, p.fitness, 1)))
  const height = clamp(p.height ?? 170, 130, 210) / 100,
    mass = clamp(p.mass ?? 65, 35, 115)
  const balance =
    0.42 * a.puissance +
    0.26 * a.acceleration +
    0.18 * a.placement +
    0.14 * clamp((mass / height ** 2 - 14) / 15)
  const speed = (4.5 + 5.25 * a.vitesse) * (1 - 0.24 * load),
    accel = (2.65 + 4.65 * a.acceleration) * (1 - 0.32 * load)
  const brake = (4.25 + 3.75 * balance) * (1 - 0.23 * load)
  const dex = 0.38 * a.controle + 0.32 * a.dribble + 0.3 * a.acceleration
  const stride = height * (1.25 + 0.57 * a.vitesse) * (1 - 0.15 * load)
  return {
    a,
    load,
    height,
    speed,
    accel,
    brake,
    turn: (6.5 + 6 * dex) * (1 - 0.25 * load),
    stride,
    frequency: speed / stride,
    stop: speed ** 2 / (2 * brake),
    to90: (0.9 * speed) / accel,
    prep: 0.132 - 0.063 * dex + 0.052 * load,
    recovery: 0.42 - 0.21 * dex + 0.18 * load,
    firm: (0.68 + balance * 0.64) * (1 - 0.22 * load),
    reach: 0.65 + 0.22 * a.defense + 0.12 * a.placement + 0.08 * balance - 0.11 * load,
    jump: (0.19 + 0.23 * a.puissance + 0.13 * a.acceleration) * (1 - 0.27 * load),
    fatigueRate: 0.009 - 0.005 * a.endurance,
    regen: 0.001 + 0.0025 * a.endurance,
    foot: p.foot ?? 'R',
    pressure: clamp(p.pressure ?? 0),
    morale: normalized(p, p.morale, 0.6),
    big: clamp(((h.bigMatchPlayer ?? 10) - 1) / 19),
    origin: p.origin,
    position: p.position,
    preferences: p.preferences ?? {},
  }
}
export function exert(c, speed, dt, extra = 0) {
  const effort = clamp(speed / c.speed)
  return (c.fatigueRate * (effort ** 2 + extra) - c.regen * Math.max(0, 1 - 3 * effort)) * dt
}
export function resolve(kind, c, x = {}, noise = 0) {
  const a = c.a,
    pressure = Math.max(c.pressure, clamp(x.pressure ?? 0)),
    rush = clamp((x.speed ?? 0) / c.speed)
  const weak = x.foot && x.foot !== c.foot ? 1 : 0,
    turn = Math.abs(Math.sin((x.angle ?? 0) / 2))
  const stress = pressure * (1 - 0.65 * a.resistancePression),
    unsteady = 1 - clamp(x.support ?? 1)
  const distance = clamp(x.distance ?? 10, 0, 100),
    incoming = clamp((x.incoming ?? 0) / 24)
  const timing = 1 - clamp(x.input ?? 1),
    tight = 1 - clamp((x.space ?? 3) / 3)
  const decisive = clamp(x.stakes ?? 0) * (1 - 0.7 * a.sangFroid - 0.2 * c.big)
  const skills = {
    control: 0.76 * a.controle + 0.24 * a.dribble,
    pass: 0.71 * a.passe + 0.17 * a.vision + 0.12 * a.controle,
    shoot: 0.58 * a.tir + 0.32 * a.finition + 0.1 * a.sangFroid,
    dribble: 0.63 * a.dribble + 0.22 * a.controle + 0.15 * a.acceleration,
    tackle: 0.55 * a.defense + 0.23 * a.placement + 0.13 * a.acceleration + 0.09 * a.puissance,
    intercept: 0.42 * a.placement + 0.4 * a.defense + 0.18 * a.vision,
    shield: 0.56 * a.puissance + 0.29 * a.controle + 0.15 * a.placement,
    header: 0.37 * a.placement + 0.29 * a.finition + 0.24 * a.puissance + 0.1 * a.concentration,
  }
  if (!Object.hasOwn(skills, kind)) throw Error('Action inconnue ' + kind)
  const difficulty = clamp(
    0.19 * stress +
      0.17 * c.load +
      0.12 * weak +
      0.12 * turn +
      0.1 * rush +
      0.14 * unsteady +
      0.19 * timing +
      0.1 * decisive +
      (kind === 'control'
        ? 0.24 * incoming + 0.09 * (1 - clamp(x.prepared ?? 1))
        : kind === 'dribble'
          ? 0.22 * tight
          : kind === 'shoot' || kind === 'pass'
            ? 0.19 * clamp(distance / 42) + 0.09 * clamp(x.laneRisk ?? 0)
            : 0.15 * incoming),
  )
  const skill = skills[kind],
    quality = clamp(skill * (1 - 0.46 * difficulty) - 0.29 * difficulty + 0.04 * (c.morale - 0.5))
  const spread =
    (0.019 + 0.178 * (1 - quality) ** 1.55 + 0.095 * difficulty) *
    (1.23 - 0.13 * a.regularite - 0.1 * a.concentration)
  const error = clamp(noise, -1, 1) * spread
  const angle = (x.direction ?? 0) + error
  const surface =
    x.surface ??
    (kind === 'control'
      ? x.height > 1.13
        ? 'chest'
        : x.height > 0.5
          ? 'thigh'
          : x.stop
            ? 'sole'
            : turn > 0.65
              ? 'outside'
              : 'inside'
      : kind === 'shoot'
        ? 'laces'
        : 'inside')
  const touch =
    (x.stop ? 0.22 : clamp(x.intent ?? 0.7) * 0.56 + 0.24) +
    (0.07 + 0.64 * (1 - quality) ** 1.55 + 0.44 * difficulty) * (0.45 + Math.abs(noise) * 0.55)
  const speed =
    kind === 'shoot'
      ? (13 + 18 * a.puissance + 2 * a.tir) * (1 - 0.25 * difficulty)
      : kind === 'pass'
        ? clamp((6 + distance * 0.57) * (1 + error), 5, 16 + 8 * a.puissance)
        : kind === 'header'
          ? 6 + 11 * quality
          : 0
  return {
    kind,
    quality,
    spread,
    error,
    angle,
    speed,
    surface,
    touch,
    foot: x.foot ?? c.foot,
    reach: c.reach * (0.78 + 0.28 * quality),
    foul: clamp(0.65 * timing + 0.25 * rush + 0.22 * turn - 0.35 * quality),
    prep: c.prep + (kind === 'shoot' ? 0.025 : 0),
    recovery: c.recovery + 0.1 * difficulty,
  }
}
// Utility only. Never called on a human command.
export function bias(c, type, ctx = {}) {
  const a = c.a,
    preference = clamp(c.preferences[type] ?? 0, -1, 1)
  const u =
    {
      pass:
        a.passe * 0.42 +
        a.vision * 0.58 +
        (c.origin === 'CENTRE_FORMATION' ? 0.2 : 0) +
        (c.position === 'MC' ? 0.12 : 0),
      dribble:
        a.dribble * 0.68 +
        a.acceleration * 0.32 +
        (c.origin === 'STREET' ? 0.19 : c.origin === 'FUTSAL' ? 0.12 : 0),
      shoot:
        a.finition * 0.55 +
        a.tir * 0.45 +
        (c.position === 'BU' ? 0.13 : c.position === 'DC' ? -0.22 : 0) +
        (ctx.urgent ? 0.19 : 0),
      protect: a.puissance * 0.65 + a.controle * 0.35 + 0.3 * c.load,
      advance: a.vitesse * 0.5 + a.placement * 0.5 - 0.3 * c.load,
    }[type] ?? 0.5
  return (u - 0.5) * 16 + preference * 4 + (1 - a.decision) * (ctx.noise ?? 0) * 9
}
