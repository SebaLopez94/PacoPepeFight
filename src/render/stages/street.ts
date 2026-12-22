import { arenas, clamp } from '../../core/content.ts'

type Stage = (typeof arenas)[number]['image']
type Pen = CanvasRenderingContext2D
type Sheet = HTMLImageElement | HTMLCanvasElement
const ink = '#20162f',
  cream = '#fff1cb',
  gold = '#ffcb44'
const tau = Math.PI * 2
const balconies = [48, 337, 546]
const catSizes = [42, 35, 30, 40]
function sprite(
  c: Pen,
  sheet: Sheet,
  index: number,
  x: number,
  y: number,
  size: number,
  angle = 0,
  dir = 1,
) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  c.rotate(angle)
  c.drawImage(
    sheet,
    (index % 4) * 112,
    Math.floor(index / 4) * 112,
    112,
    112,
    -size / 2,
    -size / 2,
    size,
    size,
  )
  c.restore()
}
function shadow(c: Pen, x: number, y: number, radius: number) {
  c.fillStyle = '#21122e64'
  c.beginPath()
  c.ellipse(x, y, radius, 3, 0, 0, tau)
  c.fill()
}
function wire(c: Pen, x: number, y: number, x2: number, y2: number, color = ink) {
  c.strokeStyle = color
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color + '64')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function smooth(t: number) {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// Low-contrast motion follows the landmarks in both editions of each painting.
export function scenery(c: Pen, stage: Stage, time: number) {
  const t = time / 1000
  c.save()
  if (stage === 'bar') {
    // Petals from the geraniums, carried out into the street.
    for (let i = 0; i < 18; i++) {
      const fall = (i * 0.67 + t * (0.12 + (i % 4) * 0.019)) % 1
      const x = balconies[i % 3] + Math.sin(t * 2 + i) * 13 + 60 * fall + Math.cos(i) * 20
      c.globalAlpha = 0.9 * Math.sin(Math.PI * fall)
      c.fillStyle = i % 2 ? '#f52242' : '#ff8583'
      c.fillRect(Math.round(x), Math.round(83 + fall * 203), 2 + 2 * Math.cos(i + 5 * t), 3)
    }
    // Steam rising from the open kitchen.
    for (let i = 0; i < 12; i++) {
      const s = (t * 0.45 + i / 12) % 1
      c.globalAlpha = 0.4 * (1 - s)
      c.fillStyle = cream
      c.fillRect(446 + Math.sin(7 * s + t * 3) * 4, 212 - s * 39, 3 + 6 * s, 3)
    }
  } else if (stage === 'islantilla') {
    // A parasail tacks above the horizon.
    const x = 299 + 128 * Math.sin(t * 0.19),
      y = 131 + 9 * Math.sin(t * 0.8)
    c.globalAlpha = 0.83
    c.translate(x, y)
    c.rotate(0.15 * Math.cos(t * 1.6))
    for (let i = -1; i <= 1; i++) wire(c, 0, 18, i * 12, 0, '#2c3668')
    for (let i = -4; i <= 4; i++) {
      c.fillStyle = i % 2 ? '#ff4647' : '#ffe485'
      c.fillRect(i * 3 - 1, Math.round(-7 + 0.4 * i * i), 3, 6)
    }
    c.fillStyle = ink
    c.fillRect(-1, 15, 3, 7)
    c.fillRect(-3, 19, 3, 2)
  } else if (stage === 'colombinas') {
    // A little fishing boat crosses the gap between the pier railings.
    const s = (t / 16) % 1
    const x = 265 + 146 * s,
      y = 207 + 1.25 * Math.sin(t * 4)
    c.beginPath()
    c.rect(280, 190, 122, 36)
    c.clip()
    c.fillStyle = '#ffce7959'
    for (let j = 0; j < 7; j++) c.fillRect(x - 14 - j * 4, y + 2 * Math.sin(t * 7 + j), 3, 1)
    c.fillStyle = ink
    c.fillRect(x - 13, y - 4, 26, 4)
    c.fillRect(x - 10, y, 19, 2)
    c.fillRect(x - 7, y - 10, 13, 6)
    c.fillRect(x - 4, y - 15, 1, 6)
    c.fillStyle = gold
    c.fillRect(x - 4, y - 15, 2, 2)
    c.fillRect(x - 5, y - 9, 4, 3)
    c.fillRect(x + 1, y - 9, 4, 3)
    c.fillRect(x - 11, y - 3, 23, 1)
    c.globalAlpha = 0.5
    for (let i = 0; i < 4; i++) c.fillRect(x + Math.sin(i + t * 5) * 4 - 4, y + 4 + i * 3, 8 - i, 1)
  }
  c.restore()
}

// One muted palette per venue keeps white highlights below those of the fighters.
const tint = { bar: '#bf59302e', islantilla: '#ffe39929', colombinas: '#55248939', malpica: '#49194547' }
function palette(atlas: HTMLImageElement, stage: Stage) {
  const layer = document.createElement('canvas')
  layer.width = atlas.naturalWidth
  layer.height = atlas.naturalHeight
  const pen = layer.getContext('2d')!
  pen.drawImage(atlas, 0, 0)
  pen.globalCompositeOperation = 'source-atop'
  pen.fillStyle = tint[stage]
  pen.fillRect(0, 0, layer.width, layer.height)
  return layer
}

// First frame of each sequence in street.webp. Four columns, 112 px per cell.
const art = {
  cat: 0,
  waiter: 4,
  bones: 8,
  raver: 12,
  ski: 16,
  balloons: 17,
  engine: 18,
  coach: 19,
  streaker: 20,
  gull: 24,
  alien: 28,
  ship: 32,
  cow: 33,
  death: 34,
  bra: 35,
  smoker: 36,
  police: 40,
  smuggler: 41,
  bale: 42,
  shark: 43,
  loo: 44,
  boxers: 47,
  drinker: 48,
  passenger: 49,
  smoke: 50,
  joint: 51,
}
type Scene = {
  c: Pen
  sheet: Sheet
  t: number
  dir: number
  x: number
  mix: number
  flashes: boolean
}

function road(
  { c, sheet, dir, mix }: Scene,
  id: number,
  x: number,
  ground: number,
  size: number,
  rise: number,
  angle = 0,
) {
  const cy = -size * 0.48 - rise
  c.save()
  c.translate(x, ground)
  shadow(c, 0, 0, size * 0.32)
  if (mix) {
    c.save()
    c.globalAlpha *= 0.19 * mix
    c.scale(1, -0.28)
    sprite(c, sheet, id, 0, cy, size, angle, dir)
    c.restore()
  }
  sprite(c, sheet, id, 0, cy, size, angle, dir)
  c.restore()
}

function lastOrders(s: Scene) {
  const { c, t, x, dir, mix } = s
  const gap = 96 - 36 * smooth((t - 1.6) / 2) + 26 * smooth((t - 3.6) / 0.7)
  const bike = x - dir * gap * 0.5
  road(s, art.death, bike, 280, 84, 0.6 * Math.sin(t * 23))
  if (mix) halo(c, bike + dir * 27, 246, 14, '#ffc156')
  const panic = Math.sin(Math.PI * clamp((t - 3.4) / 0.54, 0, 1))
  road(
    s,
    art.waiter + (Math.floor(t * 12) % 4),
    x + dir * gap * 0.5,
    283,
    81,
    3 * Math.abs(Math.sin(t * 6 * Math.PI)) + 14 * panic,
    -0.14 * panic,
  )
}

function alleyCat(s: Scene) {
  const { c, sheet, t, dir, x } = s
  const frame = Math.floor(14 * t) % 4
  const leap = 2 * Math.cos(t * 7 * Math.PI)
  const jaw = x + dir * [17, 13, 12, 16][frame]
  const y = 266 - leap
  shadow(c, x, 279, 16)
  sprite(c, sheet, art.cat + frame, x, y, catSizes[frame], 0, dir)
  sprite(c, sheet, art.joint, jaw + dir * 8, y + 1, 23, 0.64, dir)
  const ember = jaw + dir * 20
  halo(c, ember, y + 2, 6, '#ff6c22')
  // Puff trails stay behind the moving tip.
  for (let i = 0; i < 16; i++) {
    const u = (t * 1.25 + i / 16) % 1
    c.fillStyle = '#efe6db62'
    c.beginPath()
    c.arc(ember - dir * 104 * u + 3 * Math.sin(i), y - u * 30, 2 + u * 4, 0, tau)
    c.fill()
  }
  const puff = clamp((t - 3.15) / 1.9, 0, 1)
  if (puff > 0 && puff < 1) {
    c.globalAlpha *= 0.78 * Math.sin(puff * Math.PI)
    sprite(c, sheet, art.smoke, 320 + dir * 16 * puff, 263 - 76 * puff, 22 + 47 * puff)
  }
}

// He bolts down the alley as his clothes follow him out of the flat.
function caught({ c, sheet, t, dir }: Scene) {
  const depth = smooth(t / 3.2)
  const sprint = Math.max(0, t - 2.65)
  const x = 201 + 21 * depth + dir * sprint * sprint * 43
  const y = 241 + 40 * depth
  const size = 12 + 64 * depth
  shadow(c, x, y, size * 0.27)
  sprite(
    c,
    sheet,
    art.streaker + (Math.floor(t * 12) % 4),
    x,
    y - size * 0.47 - 3 * depth * Math.abs(Math.sin(6 * Math.PI * t)),
    size,
    0,
    dir,
  )
  for (let i = 0; i < 2; i++) {
    const u = clamp((t - 1.05 - i * 0.79) / 3.2, 0, 1)
    if (!u) continue
    const sway = Math.sin(Math.PI * u)
    const clothX = 88 + u * (166 + i * 41) + sway * (26 + 17 * Math.sin(u * 11 + i))
    const clothY = 70 + 202 * u * u - 17 * sway
    const clothSize = (17 + u * 15) * smooth(u * 7)
    c.save()
    c.translate(clothX, clothY)
    c.scale(1, 1 - 0.67 * smooth((u - 0.92) / 0.08))
    sprite(c, sheet, i ? art.boxers : art.bra, 0, 0, clothSize, sway * Math.sin(10 * u) * 0.85)
    c.restore()
  }
}

function streak({ c, sheet, t, dir, x }: Scene) {
  const ground = 265
  const runner = x - 38 * dir
  shadow(c, runner, ground, 18)
  sprite(
    c,
    sheet,
    art.streaker + (Math.floor(t * 12) % 4),
    runner,
    ground - 30 - 4 * Math.abs(Math.sin(t * 6 * Math.PI)),
    64,
    0,
    dir,
  )
  const bird = x + dir * (37 + 13 * Math.sin(t * 2))
  const y = 187 + 14 * Math.sin(t * 2.7)
  shadow(c, bird, ground - 6, 9)
  // Register the four differently shaped frames at the beak.
  const flap = Math.floor(t * 9) % 4
  sprite(c, sheet, art.gull + flap, bird, y + [0, 3, 6, 3][flap], 44, 0.09 * Math.cos(t * 2.7), dir)
}

function splash(c: Pen, x: number, y: number, u: number) {
  if (u <= 0 || u >= 1) return
  c.save()
  c.globalAlpha *= 1 - u * u
  for (let i = 0; i < 26; i++) {
    const dx = Math.cos(i * 13) * u * 38
    c.fillStyle = i % 2 ? '#fff5cd' : '#88dfea'
    c.fillRect(x + dx, y - u * (1 - u) * (48 + (i % 6) * 14), 2 + (i % 3), 2)
  }
  c.restore()
}

function wake(c: Pen, x: number, y: number, dir: number, t: number) {
  for (let i = 0; i < 16; i++) {
    const u = (t * 1.65 + i * 0.26) % 1
    c.fillStyle = i % 2 ? '#ffffddae' : '#a3edf4ce'
    c.fillRect(x - dir * (8 + u * 33), y - 2 * Math.sin(u * Math.PI) * (i % 4), 3 + (i % 4), 1)
  }
}

// Clip to open sea. The kiosk, swimmers, parasol and dunes are closer to camera.
function sea(c: Pen) {
  c.beginPath()
  c.rect(145, 116, 350, 78)
  c.clip()
}

function contraband({ c, sheet, t, dir, flashes }: Scene) {
  sea(c)
  const lead = 320 + dir * (t - 3) * 91
  for (let i = 0; i < 2; i++) {
    const x = lead - dir * i * 103
    const y = 189 + i * 3 + Math.sin(11 * t + i)
    c.save()
    c.globalAlpha *= smooth((490 - x) / 58)
    wake(c, x, y, dir, t)
    sprite(c, sheet, i ? art.police : art.smuggler, x, y - 13, 43, 0.05 * Math.cos(11 * t + i), dir)
    if (i && flashes) halo(c, x - dir * 3, y - 24, 10 + 4 * Math.sin(t * 12), '#49baff')
    c.restore()
  }
  const fall = clamp((t - 2.95) / 0.64, 0, 1)
  const x = 320 + dir * (12 * fall - 18)
  if (fall) {
    const y =
      178 + 12 * fall - 15 * Math.sin(Math.PI * fall) + Math.sin(8 * t) + 10 * smooth((t - 5) / 1.4)
    sprite(c, sheet, art.bale, x, y, 11, fall * 3.4)
    splash(c, x, 191, (t - 3.59) * 1.8)
  }
}

function bait({ c, sheet, t, dir }: Scene) {
  sea(c)
  const x = 320 + dir * (t - 3.45) * 64
  const y = 191 + Math.sin(t * 9)
  const lunge = smooth((t - 2.72) / 0.8)
  const fin = x - dir * (45 - 35 * lunge)
  if (t < 3) c.globalAlpha *= smooth((x - 140) / 42) * smooth((485 - x) / 60)
  if (t < 3.48) {
    wake(c, x, y, dir, t)
    sprite(c, sheet, art.ski, x, y - 11, 32, 0.08 * Math.sin(10 * t), dir)
  }
  if (t < 3.08) {
    c.fillStyle = '#354e64'
    c.beginPath()
    c.moveTo(fin - 8 * dir, y)
    c.lineTo(fin - 6 * dir, y - 10)
    c.lineTo(fin + 8 * dir, y)
    c.fill()
    wake(c, fin, y, dir, t)
  }
  const u = clamp((t - 3.05) / 1.05, 0, 1)
  if (u > 0 && u < 1)
    sprite(c, sheet, art.shark, fin, y + 22 - 39 * Math.sin(Math.PI * u), 58, 1.3 * (u - 0.5), dir)
  splash(c, 320 + dir * 11, 192, (t - 3.4) * 1.1)
  const rise = smooth((t - 4) / 0.9) * (1 - smooth((t - 5.62) / 0.92))
  if (rise)
    sprite(
      c,
      sheet,
      art.passenger,
      320 + dir * 13 * rise,
      y + 17 - 29 * rise,
      34,
      0.14 * Math.sin(t * 3),
    )
}

function train({ c, sheet, t, dir, x }: Scene) {
  wire(c, x - 62, 246, x + 62, 246)
  for (let i = 0; i < 3; i++) {
    const car = x + dir * 62 * (1 - i)
    const y = 227 + 0.75 * Math.sin(t * 17 + i)
    shadow(c, car, 254, 31)
    halo(c, car, 257, 17, '#f59640')
    if (!i) sprite(c, sheet, art.engine, car, y, 64, 0, dir)
    else {
      c.save()
      c.translate(car, y)
      c.scale(dir, 1)
      c.fillStyle = '#391937'
      c.fillRect(-28, -15, 56, 19)
      sprite(c, sheet, i === 1 ? art.drinker : art.passenger, 0, 0, 37, 0.12 * Math.sin(t * 6 + i))
      // Keep roof, supports, wheels and near-side panel in front of riders.
      c.beginPath()
      c.rect(-32, -32, 64, 64)
      c.rect(-27, -16, 54, 18)
      c.clip('evenodd')
      sprite(c, sheet, art.coach, 0, 0, 64)
      c.restore()
    }
  }
  for (let i = 0; i < 7; i++) {
    const s = (t * 0.9 + i / 7) % 1
    c.fillStyle = '#ffe9f675'
    c.fillRect(x + dir * (77 - s * 35), 202 - 25 * s, 6 - 4 * s, 5 - 3 * s)
  }
}

function balloonRide({ c, sheet, t, dir, flashes }: Scene) {
  const u = smooth(t / 3.5)
  const x = 339 + dir * (35 - 32 * u + 7 * Math.sin(t * 2))
  const y = 208 - 126 * u
  const fall = clamp((t - 3.5) / 1.14, 0, 1)
  const bx = x + 5 * Math.sin(t * 3)
  c.beginPath()
  c.rect(272, 0, 132, 224)
  c.clip()
  if (t < 3.5) {
    sprite(c, sheet, art.balloons, x, y, 55, 0.07 * Math.sin(t * 3))
    for (const d of [-1, 1]) wire(c, x, y + 24, bx + d * 10, y + 32, cream)
    if (t > 2.65 && flashes) {
      const py = 177 - 97 * ((t - 2.65) / 0.85) ** 2
      c.fillStyle = gold
      c.fillRect(x - 1, py, 2, 6)
      halo(c, x, py, 8, '#ff934e')
    }
  } else if (fall < 0.62 && flashes) {
    c.save()
    c.globalAlpha *= 1 - fall / 0.62
    for (let i = 0; i < 21; i++) {
      const a = (i * tau) / 21
      c.fillStyle = [gold, '#f8565d', '#8ad3ff'][i % 3]
      c.fillRect(x + 79 * fall * Math.cos(a), y + 79 * fall * Math.sin(a) + 52 * fall ** 2, 3, 3)
    }
    c.restore()
  }
  // The firework pops the balloons, leaving a short free fall into the river.
  if (fall < 1)
    sprite(
      c,
      sheet,
      art.bones + (Math.floor(t * 6) % 4),
      bx,
      y + 51 + 117 * fall * fall - 9 * fall,
      43,
      fall * tau + 0.1 * Math.sin(t * 3),
    )
  splash(c, 339, 221, (t - 4.45) / 1.05)
}

// A cabin on the right rim rocks, the windows fog over and the laundry flies out.
function honeymoon({ c, sheet, t }: Scene) {
  const rock = smooth(t / 1.5) * (1 - smooth((t - 3.9) / 1.8))
  c.save()
  c.translate(206, 109)
  c.rotate(0.39 * Math.sin(7 * t + t * t) * rock)
  c.fillStyle = '#351537'
  c.fillRect(-9, 0, 18, 18)
  c.fillStyle = '#ff4466'
  c.fillRect(-10, 0, 20, 3)
  c.fillStyle = '#1da9aa'
  c.fillRect(-9, 11, 18, 6)
  c.fillStyle = '#ffcd75'
  for (let i = -1; i <= 1; i++) c.fillRect(5 * i - 2, 4, 4, 6)
  c.fillStyle = '#fff3db'
  c.globalAlpha *= 0.73 * rock
  c.fillRect(-7, 4, 14, 6)
  c.restore()
  if (rock) halo(c, 206, 117, 13 * rock, '#ff5d82')
  for (let i = 0; i < 2; i++) {
    const u = clamp((t - 1.6 - i * 1.23) / 3.2, 0, 1)
    if (u <= 0 || u >= 1) continue
    const x = 211 + u * (118 + i * 22) + 10 * Math.sin(11 * u)
    const y = 116 - 26 * Math.sin(Math.PI * u) + 98 * u * u
    c.save()
    c.globalAlpha *= smooth((1 - u) * 16)
    sprite(
      c,
      sheet,
      i ? art.boxers : art.bra,
      x,
      y,
      (17 + u * 18) * smooth(u * 8),
      0.64 * Math.sin(u * 14),
    )
    c.restore()
  }
  splash(c, 329, 214, (t - 4.8) * 1.45)
  splash(c, 351, 214, (t - 6.03) * 1.45)
}

function abduction({ c, sheet, t, dir }: Scene) {
  const x = 320 + dir * 201
  const arrive = smooth(t / 1.52),
    depart = smooth((t - 5.3) / 1.65)
  const height = 92 + 4 * Math.sin(t * 4)
  const beam = smooth((t - 1.15) * 3) * (1 - smooth((t - 4.91) * 3))
  if (beam) {
    c.save()
    c.globalAlpha *= beam
    const column = c.createLinearGradient(x, height, x, 249)
    column.addColorStop(0, '#a8fffebd')
    column.addColorStop(1, '#52dce61a')
    c.fillStyle = column
    c.beginPath()
    c.moveTo(x - 9, height)
    c.lineTo(x + 9, height)
    c.lineTo(x + 38, 249)
    c.lineTo(x - 38, 249)
    c.fill()
    halo(c, x, 239, 31, '#70fadb')
    c.restore()
  }
  const lift = smooth((t - 1.6) / 1.57)
  const drop = smooth((t - 3.72) / 1.21)
  const scale = 1 - lift + drop
  const bounce = Math.sin(Math.PI * clamp((t - 4.93) / 0.46, 0, 1))
  const y = height + (249 - height) * scale - bounce * 9
  if (scale) {
    const frame = [0, 1, 2, 3, 2, 1][Math.floor(t * 7) % 6]
    const alien = t > 3.7
    const cow = dir > 0 && !alien
    const id = alien ? art.alien + frame : cow ? art.cow : art.raver + (Math.floor(t * 7) % 4)
    const size = (alien ? 67 + frame * 3 : 76) * scale
    shadow(c, x, 249, 24 * scale)
    sprite(
      c,
      sheet,
      id,
      x,
      y - size * (cow ? 0.42 : 0.48),
      size,
      (1 - scale) * 0.75 + 0.035 * Math.sin(t * 7),
      -dir,
    )
  }
  sprite(
    c,
    sheet,
    art.ship,
    x + dir * (c.canvas.width / 4 - 126) * (1 - arrive + depart),
    height,
    79,
    0.07 * Math.sin(t * 4),
  )
}

function badTrip({ c, sheet, t }: Scene) {
  // He leans out from behind the crate at the edge of the dance floor.
  const out = smooth(t / 1.24) * (1 - smooth((t - 5.75) / 1.25))
  const x = 591 - 81 * out
  c.beginPath()
  c.rect(390, 100, 158, 150)
  c.clip()
  const cough = smooth((t - 2.6) / 0.3) * (1 - smooth((t - 3.75) / 0.3))
  const flop = smooth((t - 3.82) / 0.51)
  const frame = t < 1.78 ? 0 : t < 2.8 ? 1 : t < 4.09 ? 2 : 3
  const shake = cough * Math.sin(t * 27)
  shadow(c, x, 247, 25)
  sprite(
    c,
    sheet,
    art.smoker + frame,
    x + shake,
    247 - 28 + flop * 8 + shake * 2,
    58 + flop * 5,
    shake * 0.09 + Math.sin(flop * Math.PI) * 0.34,
    -1,
  )
  const puff = clamp((t - 1.82) / 3.35, 0, 1)
  if (puff > 0 && puff < 1) {
    c.globalAlpha *= 0.75 * Math.sin(puff * Math.PI)
    sprite(c, sheet, art.smoke, x - 24 - 36 * puff, 209 - 77 * puff, 16 + 63 * puff, -0.21 * puff)
  }
}

// The cubicle stays put between events. Register all poses by the door hinge.
function cubicle(c: Pen, sheet: Sheet, t: number) {
  const rock = smooth(t / 1.34) * (1 - smooth((t - 2.65) / 0.72))
  const open = smooth((t - 2.87) / 0.54)
  const frame = open < 0.15 ? 0 : open < 0.79 ? 1 : 2
  c.save()
  shadow(c, 45, 248, 37)
  c.translate(45, 248)
  c.rotate(0.068 * Math.sin(7 * t + t * t) * rock)
  // The half-open pose still has the bra on the handle. Close with the bare door.
  const close = smooth((t - 5.8) / 0.34)
  if (close < 1) sprite(c, sheet, art.loo + frame, frame === 2 ? -5 : 0, -43, 91)
  if (close) {
    c.globalAlpha *= close
    sprite(c, sheet, art.loo, 0, -43, 91)
  }
  if (frame === 0 && t < 3.3) {
    c.globalAlpha *= smooth(t / 0.48)
    sprite(c, sheet, art.bra, -18, -49, 19, 0.25 * Math.sin(t * 9) * rock)
  }
  c.restore()
  const u = clamp((t - 3.25) / 1.04, 0, 1)
  if (u) {
    c.save()
    c.globalAlpha *= smooth((6.9 - t) / 0.77)
    c.translate(26 - 13 * u, 196 + 53 * u * u)
    c.scale(1, 1 - 0.6 * smooth((u - 0.92) / 0.08))
    sprite(c, sheet, art.bra, 0, 0, 19, 0.6 * Math.sin(8 * u))
    c.restore()
  }
}
function afterParty({ c, sheet, t }: Scene) {
  cubicle(c, sheet, t)
}

const scenes = {
  bar: [lastOrders, alleyCat, caught],
  islantilla: [streak, contraband, bait],
  colombinas: [train, balloonRide, honeymoon],
  malpica: [abduction, badTrip, afterParty],
}
// Clock and shuffle are local to the renderer. No timers, simulation events or rollback snapshots.
export class Street {
  private age = -1.2
  private event = -1
  private direction = 1
  private duration = 0
  private queue: number[] = []
  private previous = -1
  private round = 1
  private stage?: Stage
  private sheet?: HTMLCanvasElement

  advance(seconds: number, round = 1) {
    // Keep the shuffle between rounds, but don't resume a half-finished scene.
    if (this.round !== round) {
      this.round = round
      this.age = -1.2
      this.event = -1
      this.duration = 0
    }
    this.age += seconds
    if (this.age >= this.duration) {
      if (this.event !== -1) {
        this.age = -2.4 - Math.random() * 2.8
        this.duration = 0
        this.event = -1
        return
      }
      if (!this.queue.length) {
        const first =
          this.previous < 0
            ? Math.floor(Math.random() * 3)
            : (this.previous + 1 + Math.floor(Math.random() * 2)) % 3
        const step = Math.random() < 0.5 ? 1 : 2
        this.queue.push(first, (first + step) % 3, (first + 2 * step) % 3)
      }
      this.event = this.queue.shift()!
      this.previous = this.event
      this.direction = Math.random() < 0.5 ? 1 : -1
      this.duration = 7
    }
  }

  draw(c: Pen, atlas: HTMLImageElement, stage: Stage, mix: number, flashes = true) {
    if (this.event < 0 && stage !== 'malpica') return
    if (!this.sheet || this.stage !== stage) {
      this.sheet = palette(atlas, stage)
      this.stage = stage
    }
    const sheet = this.sheet
    const scene = scenes[stage][this.event]
    if (stage === 'malpica' && scene !== afterParty) cubicle(c, sheet, 0)
    if (!scene) return
    const t = this.age,
      dir = this.direction
    const u = (2 * t) / this.duration - 1
    const x = 320 + dir * u * (449 + (c.canvas.width / 4 - 299) * u * u)
    c.save()
    if (scene !== afterParty) c.globalAlpha *= smooth(t / 0.72) * smooth((this.duration - t) / 0.72)
    scene({ c, sheet, t, dir, x, mix, flashes })
    c.restore()
  }
}
