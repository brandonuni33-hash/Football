// Nominal seconds. Strike contact rescaled per action. Direction +X = left in actor space.
export const clips = {
  idle: [0, 'Repos'],
  walk: [1.28, 'Marche'],
  jog: [2.42, 'Footing'],
  run: [3.88, 'Course'],
  sprint: [7, 'Sprint'],
  accelerate: [4, 'Départ'],
  strafeLeft: [2, 'Pas gauche'],
  strafeRight: [2, 'Pas droit'],
  backpedal: [2, 'Recul'],
  dribble: [3.1, 'Conduite'],
  brake: [0, 'Freinage'],
  turn: [0, 'Pivot'],
  control: [0, 'Réception'],
  feint: [0, 'Feinte'],
  shield: [0, 'Protection'],
  tackle: [0, 'Tacle'],
  shoot: [0, 'Frappe'],
  pass: [0, 'Passe'],
  save: [0, 'Parade'],
  jump: [0, 'Saut'],
}
export const events = {
  // duration, contact start/end, recovery start, interruptible from, point, active side
  shoot: [0.57, 0.05, 0.09, 0.23, 0.35, 'cou-de-pied', 'fort'],
  pass: [0.45, 0.05, 0.09, 0.18, 0.27, 'intérieur', 'fort'],
  control: [0.31, 0, 0.105, 0.15, 0.18, 'intérieur / extérieur', 'arrivée'],
  dribble: [0.67, 0.17, 0.24, 0.31, 0.26, 'chaussure', 'alterné'],
  tackle: [0.49, 0.07, 0.155, 0.23, 0.39, 'pointe', 'fort'],
  save: [0.56, 0.11, 0.31, 0.35, 0.48, 'mains', 'deux'],
  feint: [0.43, 0.12, 0.21, 0.26, 0.26, 'appui', 'opposé'],
  jump: [0.88, 0.17, 0.67, 0.68, 0.78, 'sol', 'deux'],
  brake: [0.35, 0, 0.14, 0.21, 0.24, 'sol', 'appui'],
  turn: [0.36, 0.06, 0.17, 0.2, 0.26, 'sol', 'appui'],
  shield: [1, 0, 1, 1, 0, 'épaule', 'opposé'],
}
export function jumpPose(actor, t, h) {
  const air = 2 * Math.sqrt((2 * h) / 9.81),
    u = Math.max(0, Math.min(1, (t - 0.15) / air))
  const bend = Math.max(0, 1 - Math.abs(t - 0.09) / 0.09) + Math.max(0, 1 - Math.abs(t - air - 0.22) / 0.09)
  actor.root.position.y = 4 * h * u * (1 - u)
  const src = actor.root.children[0]
  src.getObjectByName('hips').position.y -= bend * 0.059
  for (const side of ['left', 'right']) {
    src.getObjectByName(side + '_upper_leg').rotateX(-0.37 * bend - 0.24 * Math.sin(Math.PI * u))
    src.getObjectByName(side + '_lower_leg').rotateX(0.74 * bend + 0.42 * Math.sin(Math.PI * u))
    src.getObjectByName(side + '_upper_arm').rotateX(-0.88 * Math.sin(Math.PI * u))
  }
}
