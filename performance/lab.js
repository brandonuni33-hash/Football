import { profiles, preset, ORIGINS, football, mental, capabilities, clamp, resolve } from './engine.js'
import { simulate } from './simulation.js'
import { clips, events, jumpPose } from './clips.js'
import { createMatch } from './game/src/sim'
import { scene } from './scene.js'
const $ = (id) => document.getElementById(id),
  put = (id, str) => ($(id).textContent = str)
const labels =
  'Vitesse|Accélération|Endurance|Puissance|Finition|Tir|Passe|Contrôle|Dribble|Vision|Placement|Défense|Concentration|Sang-froid|Décision|Régularité|Résist. pression'.split(
    '|',
  )
let profile = preset(),
  saved,
  match,
  play = false,
  paused = false,
  wide = false,
  yaw = 0.4,
  step = 0,
  t = 0,
  log = [],
  jump = -1
let keys = {},
  taps = {},
  stick = { x: 0, z: 0 },
  snap = true,
  session = 0,
  lastEvent = ''
const selected = () => $('person').selectedIndex
const fmt = (n, d = 2) => Number(n).toFixed(d).replace('.', ',')
const option = (id, k, name) => $(id).add(new Option(name, k))
for (const name of profiles) option('profile', name, name.replaceAll('_', ' '))
for (const k in ORIGINS) option('origin', k, k.replaceAll('_', ' '))
for (const [k, [, name]] of Object.entries(clips)) option('clip', k, name)
$('clip').value = 'run'
$('profile').value = 'STREET'
const controls = []
function slider(parent, key, name, path = '', min = 1, max = 99, factor = 1) {
  const l = document.createElement('label')
  l.className = 'slider'
  l.innerHTML =
    '<span>' +
    name +
    '</span><input aria-label="' +
    name +
    '" id="' +
    key +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '"><output></output>'
  $(parent).append(l)
  const input = $(key),
    value = () => (path ? profile[path] : profile)
  input.oninput = () => {
    value()[key] = +input.value / factor
    l.lastChild.value = input.value
    if (match && (key === 'fatigue' || key === 'fitness')) match.workload[0] = 0
    compare()
    put('simOut', '')
  }
  controls.push(() => {
    input.value = Math.round(value()[key] * factor)
    l.lastChild.value = input.value
  })
}
function heading(parent, text) {
  const h = document.createElement('h3')
  h.textContent = text
  $(parent).append(h)
}
;[...football, ...mental].forEach((k, i) => {
  if ([0, 4, 12].includes(i))
    heading('sliders', { 0: 'Physique', 4: 'Technique & tactique', 12: 'Mental' }[i])
  slider('sliders', k, labels[i], i < 12 ? 'attributes' : 'mental')
})
for (const [k, l, max] of [
  ['consistency', 'Constance', 16],
  ['bigMatchPlayer', 'Grands matchs', 20],
  ['injuryProneness', 'Fragilité', 20],
])
  slider('hidden', k, l, 'hidden', 1, max)
heading('ctx', 'Gabarit & contexte')
for (const [k, l, min, max] of [
  ['age', 'Âge', 14, 42],
  ['height', 'Taille nue · cm', 140, 205],
  ['mass', 'Poids · kg', 38, 104],
  ['fitness', 'Condition %', 0, 100],
  ['fatigue', 'Fatigue %', 0, 100],
  ['morale', 'Moral %', 0, 100],
  ['pressure', 'Pression %', 0, 100],
])
  slider('ctx', k, l, '', min, max, min === 0 ? 100 : 1)
function compare() {
  const line = (p) => {
    const c = capabilities(p)
    return fmt(c.speed, 1) + ' m/s  ·  ' + fmt(resolve('shoot', c).speed, 1) + ' m/s au tir'
  }
  put('compare', saved ? 'A   ' + line(saved) + '\nB   ' + line(profile) : 'Plafonds   ' + line(profile))
  $('restore').disabled = !saved
}
function refresh() {
  controls.forEach((f) => f())
  for (const k of ['foot', 'origin', 'position']) $(k).value = profile[k]
  if (match) {
    match.profiles[0] = profile
    match.workload[0] = 0
    match.setFoot(profile.foot === 'L')
  }
  compare()
  put('simOut', '')
  snap = true
}
try {
  saved = JSON.parse(localStorage.getItem('stp.performance.A.v1'))
} catch {}
$('save').onclick = () => {
  saved = structuredClone(profile)
  try {
    localStorage.setItem('stp.performance.A.v1', JSON.stringify(saved))
  } catch {}
  compare()
}
$('restore').onclick = () => {
  $('profile').selectedIndex = -1
  profile = structuredClone(saved)
  refresh()
}
$('profile').onchange = () => {
  profile = preset($('profile').value)
  refresh()
}
for (const k of ['foot', 'origin', 'position'])
  $(k).onchange = () => {
    profile[k] = $(k).value
    if (match && k === 'foot') match.setFoot(profile.foot === 'L')
    put('simOut', '')
    snap = true
  }
$('sim').onclick = () => {
  put('simOut', 'Calcul en cours…')
  setTimeout(() => {
    function batch(p) {
      let gf = 0,
        ga = 0,
        s = 0,
        ok = 0,
        g = 0
      for (let i = 0; i < 100; i++) {
        const m = simulate(p, { seed: 481 + i, format: +$('format').value })
        gf += m.teamGoals
        ga += m.opponentGoals
        g += m.goals
        s += m.stats[0].pass || 0
        ok += m.stats[0].passOk || 0
      }
      return (
        fmt(gf / 100) +
        ' – ' +
        fmt(ga / 100) +
        '  ·  ' +
        Math.round((100 * ok) / Math.max(1, s)) +
        ' %  ·  ' +
        g
      )
    }
    put(
      'simOut',
      'Score moyen  /  passes  /  buts individuels\n' +
        (saved ? 'A   ' + batch(saved) + '\n' : '') +
        'B   ' +
        batch(profile),
    )
  }, 20)
}
$('format').onchange = () => put('simOut', '')
const keymap = {
  KeyD: 'r',
  ArrowRight: 'r',
  KeyQ: 'l',
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyW: 'u',
  KeyZ: 'u',
  ArrowUp: 'u',
  KeyS: 'd',
  ArrowDown: 'd',
  ShiftLeft: 'sprint',
  KeyE: 'shield',
  KeyR: 'brake',
  Space: 'shoot',
  KeyF: 'pass',
  KeyC: 'feint',
  KeyT: 'tackle',
  KeyJ: 'jump',
  KeyB: 'call',
}
function tap(k) {
  taps[k] = true
}
window.onkeydown = (e) => {
  if (play && keymap[e.code]) {
    e.preventDefault()
    if (!e.repeat) {
      keys[keymap[e.code]] = 1
      tap(keymap[e.code])
    }
  }
}
window.onkeyup = (e) => delete keys[keymap[e.code]]
window.onblur = () => {
  keys = {}
  stick = { x: 0, z: 0 }
}
for (const [k, title] of Object.entries({
  shoot: 'Tir',
  pass: 'Passe',
  sprint: 'Sprint',
  feint: 'Feinte',
  tackle: 'Tacle',
  shield: 'Protéger',
  jump: 'Saut',
})) {
  const b = document.createElement('button')
  b.textContent = title
  b.id = k
  $('keys').append(b)
  b.onpointerdown = (e) => {
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    keys[k] = 1
    tap(k)
    b.classList.add('active')
  }
  b.onlostpointercapture = () => {
    delete keys[k]
    b.classList.remove('active')
  }
}
$('brake').onclick = () => {
  $('brake').classList.toggle('active')
  keys.brake = $('brake').classList.contains('active')
}
$('call').onclick = () => tap('call')
const pad = $('pad')
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId)
  pad.onpointermove(e)
}
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return
  const b = pad.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    z = e.clientY - b.top - b.height / 2,
    k = Math.max(36, Math.hypot(x, z))
  stick = { x: x / k, z: z / k }
  $('knob').style.transform = 'translate(' + stick.x * 31 + 'px,' + stick.z * 31 + 'px)'
}
pad.onlostpointercapture = () => {
  stick = { x: 0, z: 0 }
  $('knob').style.transform = ''
}
function pause(v) {
  paused = v
  for (const k of ['pause', 'freeze']) put(k, v ? 'Lecture' : 'Pause')
}
function mode(v) {
  play = v
  pause(false)
  snap = true
  log = []
  t = 0
  jump = -1
  keys = {}
  taps = {}
  document.body.classList.toggle('play', v)
  $('play').classList.toggle('active', v)
  $('studio').classList.toggle('active', !v)
  put(
    'guide',
    play
      ? 'Attaque vers la droite. ZQSD / flèches ou stick • Maj sprint • F passe • E protection • Espace tir • C feinte • T tacle • J saut. Maintiens une direction puis touche Recevoir.'
      : 'Choisis un geste ou glisse sur le joueur pour pivoter. Duo compare le gabarit actif à celui de A. Les valeurs estimées sont signalées par ≈.',
  )
}
const names = [
  'm/s · km/h',
  '0–90 % ≈',
  'Frein ≈',
  'Rotation max',
  'Cycles/s',
  'Tir · m/s',
  'Écart ang.',
  'Écart +150 ms',
  'Reprise ≈',
  'Fatigue',
]
$('metrics').innerHTML = names
  .map((n, i) => '<div><small>' + n + '</small><strong id="m' + i + '">—</strong></div>')
  .join('')
async function start() {
  window.stpStartup.status('Initialisation du terrain et des joueurs…')
  const [world, m] = await Promise.all([
    scene($('viewport')),
    createMatch().then((game) => {
      window.stpStartup.done('Physique prête')
      return game
    }),
  ])
  match = m
  if (world.lite) {
    $('wire').closest('label').hidden = true
    $('wire').disabled = true
  }
  const lineup = () => {
    match.beginSession('lab-live-' + ++session, profile)
    match.profiles = [
      profile,
      ...['FUTSAL', 'CENTRE_FORMATION', 'STREET', 'ATHLETE', 'CLUB_AMATEUR'].map(preset),
    ]
    match.setFoot(profile.foot === 'L')
  }
  lineup()
  refresh()
  mode(false)
  $('play').disabled = $('studio').disabled = false
  $('play').onclick = () => mode(true)
  $('studio').onclick = () => mode(false)
  $('reset').onclick = async () => {
    const next = await createMatch()
    match.dispose()
    match = next
    lineup()
    mode(true)
  }
  $('defend').onclick = () => {
    match.drill(false, 0, true)
    snap = true
    pause(false)
  }
  $('thigh').onclick = () => {
    match.drill(true, 4)
    snap = true
    pause(false)
  }
  $('head').onclick = () => {
    match.drill(true, 7.8)
    tap('jump')
    snap = true
    pause(false)
  }
  $('high').onclick = () => {
    match.drill(true, 5.55)
    snap = true
    pause(false)
  }
  for (const k of ['dual', 'bones', 'wire', 'feet']) $(k).onchange = () => (snap = true)
  $('carry').onclick = () => {
    match.drill(false)
    snap = true
    pause(false)
  }
  $('receive').onclick = () => {
    match.drill()
    snap = true
    pause(false)
  }
  $('cam').onclick = () => {
    wide = !wide
    put('cam', wide ? 'Vue proche' : 'Vue large')
  }
  $('view').onclick = () => (yaw += Math.PI / 4)
  $('pause').onclick = $('freeze').onclick = () => pause(!paused)
  $('step').onclick = () => {
    pause(true)
    step = 1 / 30
  }
  $('clip').onchange = () => {
    t = 0
    pause(false)
  }
  $('person').onchange = () => (snap = true)
  const canvas = world.renderer.domElement
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (!play && canvas.hasPointerCapture(e.pointerId)) yaw -= e.movementX * 0.014
  }
  let prev = performance.now(),
    count = 0,
    start = prev,
    lastUi = 0
  function frame(now) {
    const dt = paused ? step : clamp((now - prev) / 1000, 0, 0.08) * (play ? 1 : +$('rate').value)
    step = 0
    prev = now
    t += dt
    count++
    if (now - start > 900) {
      if ((count * 1000) / (now - start) < 29) world.eco()
      put('fps', 'V1   /   ' + Math.round((count * 1000) / (now - start)) + ' FPS')
      start = now
      count = 0
    }
    const index = selected(),
      dual = !play && $('dual').checked,
      second = index === 0 ? 1 : 0
    const hero = world.select(index, !play && $('wire').checked)
    if (dt && play) {
      let x = stick.x + (keys.r || 0) - (keys.l || 0),
        z = stick.z + (keys.d || 0) - (keys.u || 0),
        len = Math.max(1, Math.hypot(x, z))
      for (const k of ['skill', 'strike', 'distribution']) match[k] = $(k).value
      match.step(dt, {
        ...taps,
        x: x / len,
        z: z / len,
        sprint: !!keys.sprint,
        shield: !!keys.shield,
        brake: !!keys.brake,
      })
      taps = {}
      for (const e of match.events)
        log.unshift(
          Math.floor(match.elapsed) +
            ' s   ' +
            (e.player === 0 ? 'Toi' : match.players[e.player]?.name) +
            '  /  ' +
            e.type,
        )
      log.length = Math.min(3, log.length)
    }
    const cap = capabilities(profile, play ? match.workload[0] : 0),
      p = match.players[0],
      clip = $('clip').value
    const request = play ? (match.flight >= 0 ? 'jump' : p.action) : clip,
      ev = events[request],
      clock = play ? p.actionTime : t % ((ev?.[0] ?? 1.4) + 0.48)
    const speed = play
      ? Math.hypot(p.vx, p.vz)
      : clip === 'sprint'
        ? cap.speed
        : Math.min(cap.speed, clips[clip][0])
    const ball = play
      ? match.ball
      : ['pass', 'shoot', 'control', 'dribble', 'feint', 'tackle', 'shield'].includes(clip)
        ? { x: (dual ? -0.67 : 0) + (profile.foot === 'R' ? -0.12 : 0.12), y: 0.115, z: 0.38, vx: 0, vz: 0 }
        : null
    jump = match.flight
    for (const [j, a] of world.actors.entries()) {
      const main = j === index,
        other = dual && j === second
      a.root.visible = play || main || other
      if (!a.root.visible) continue
      const player = match.players[main ? 0 : j === 0 ? index : j],
        cfg = main ? profile : other ? (saved ?? preset('Confirmé')) : null
      const c = cfg ? (main ? cap : capabilities(cfg)) : player.cap
      const scale = cfg ? (cfg.height + 5) / 170 : 1
      a.root.scale.setScalar(scale)
      a.root.children[0].scale.x = Math.abs(a.root.children[0].scale.x) * (cfg?.foot === 'L' ? -1 : 1)
      a.root.position.set(play ? player.x : dual ? (main ? -0.67 : 0.67) : 0, 0, play ? player.z : 0)
      if (!dt && !snap) {
        if (play && main && jump >= 0)
          a.root.position.y = Math.max(
            0,
            Math.sqrt(19.62 * c.jump) * (jump - 0.15) - 4.905 * (jump - 0.15) ** 2,
          )
        continue
      }
      if (play)
        a.update(dt, Math.hypot(player.vx, player.vz), player.action, 0, player.actionTime, {
          player,
          ball,
          snap,
          quality: main ? 1 : 0,
        })
      else {
        const v = clip === 'sprint' ? c.speed : Math.min(c.speed, clips[clip][0])
        const side = clip.startsWith('strafe'),
          sign = clip === 'strafeRight' || clip === 'backpedal' ? -1 : 1
        const proxy = {
          fx: 0,
          fz: 1,
          vx: side ? v * sign : 0,
          vz: side ? 0 : v * sign,
          cap: c,
          contactTime: c.prep + (clip === 'shoot' ? 0.025 : 0),
        }
        a.update(dt, v, clip, 0, clock, {
          player: proxy,
          ball: main ? ball : null,
          snap,
          quality: 1,
          inPlace: true,
        })
      }
      if ((play && main && jump >= 0) || (!play && clip === 'jump')) jumpPose(a, play ? jump : clock, c.jump)
    }
    world.render({
      clip,
      zoom: +$('zoom').value,
      play,
      index,
      dual,
      bones: $('bones').checked,
      feet: $('feet').checked,
      wide,
      yaw,
      p,
      b: ball,
      dt,
    })
    window.stpStartup.ready()
    snap = false
    if (now - lastUi > 72 || paused) {
      lastUi = now
      const phase = hero.root.userData.phase ?? 0,
        stance = hero.root.userData.stance ?? 0.3
      const foot =
        speed < 0.1
          ? 'G + D'
          : phase < stance
            ? profile.foot === 'L'
              ? 'D'
              : 'G'
            : (phase + 0.5) % 1 < stance
              ? profile.foot === 'L'
                ? 'G'
                : 'D'
              : '–'
      put('actor', (world.lite ? 'Vue légère · ' : '') + $('person').value + '   /   ' + profile.age + ' ans')
      put('action', play && match.finished ? 'Fin du match' : (clips[request]?.[1] ?? request))
      put(
        'status',
        play
          ? match.receiving
            ? 'Réception'
            : p.hasBall
              ? 'Possession'
              : 'Sans ballon'
          : 'Appui ' + foot + '   ·   ' + Math.floor(clock * 30) + ' F',
      )
      put(
        'score',
        play
          ? match.score.join(' – ') + '    ' + Math.ceil(180 - match.elapsed) + ' s'
          : paused
            ? 'PAUSE'
            : '× ' + $('rate').value,
      )
      const kick = play ? match.lastAction : resolve('shoot', cap, { distance: 15 }, 0.6)
      const touch = play ? match.lastTouch : resolve('control', cap, { incoming: 11, angle: 2 }, 0.6)
      $('m7').previousElementSibling.textContent = play ? 'Écart +150 ms' : 'Touche cible'
      const prefix = play ? '' : '≈ '
      const values = [
        fmt(speed, 1) + ' / ' + fmt(speed * 3.6, 1),
        fmt(cap.to90) + ' s',
        fmt(cap.stop, 1) + ' m',
        Math.round((cap.turn * 180) / Math.PI) + '°/s',
        fmt(speed / cap.stride),
        kick?.kind === 'shoot' ? prefix + fmt(kick.speed, 1) : '—',
        kick ? prefix + fmt((kick.error * 180) / Math.PI, 1) + '°' : '—',
        play
          ? match.measuredGap != null
            ? fmt(match.measuredGap) + ' m'
            : '—'
          : '≈ ' + fmt(touch.touch) + ' m',
        fmt(cap.recovery) + ' s',
        fmt(cap.load * 100, 1) + ' %',
      ]
      values.forEach((v, i) => put('m' + i, v))
      const impact = ['shoot', 'pass'].includes(clip) ? cap.prep + (clip === 'shoot' ? 0.025 : 0) : null
      put(
        'log',
        play
          ? (p.boot?.surface ?? match.lastTouch?.surface ?? '') + '\n' + log.join('\n')
          : ev
            ? 'Contact  ' +
              Math.round((impact ? impact - 0.017 : ev[1]) * 1000) +
              '–' +
              Math.round((impact ? impact + 0.023 : ev[2]) * 1000) +
              ' ms\n' +
              ev[5] +
              '   /   ' +
              ev[6]
            : 'Cycle  ' + Math.round(phase * 100) + ' %\nGauche vert   /   Droite bleu',
      )
      put(
        'modeInfo',
        dual
          ? 'B actif   /   A ou confirmé'
          : ball
            ? 'Repère chaussure · vert si aligné'
            : 'Glisser pour tourner',
      )
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch((e) => {
  window.stpStartup.fail(e?.message || 'Échec du chargement. Ouvre le lien dans Safari ou Chrome.')
  console.error(e)
})
