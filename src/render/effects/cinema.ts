import { portableFinale } from '../../ultimates/finale.ts'
import { finishCue } from '../../ultimates/director.ts'
import { paintCue } from '../../ultimates/effects.ts'
import { arm, rave } from './excavator.ts'
import { boom } from './boom.ts'
import { drawCel } from '../../animation/sprites.ts'
import { kaleidoscope, bigLeaf } from './trip.ts'
import { clamp, palette, poses, rules as R } from '../../core/content.ts'
import type { Pose } from '../../core/content.ts'
import type { Fighter, Match } from '../../combat/combat.ts'
import { dancer } from './cabaret.ts'
import { stamp } from './stickers.ts'
import { vinyl } from './indie.ts'

type Pen = CanvasRenderingContext2D
type Art = Record<string, HTMLImageElement>
const ink = '#0c0921',
  cream = '#fff6db',
  yellow = '#ffdb46'
const themes: Record<string, { shade: string; color: string; title: string[]; ko: string }> = {
  fede: {
    shade: '#08418a',
    color: '#78e1ff',
    title: ['TE LA HAGO', 'CORTA…'],
    ko: 'FIN DEL AUDIO 1 DE 17.',
  },
  paco: {
    shade: '#035565',
    color: '#ffe044',
    title: ['¡NO TOQUES', 'EL BOTÓN!'],
    ko: 'ERA PA APAGAR LA LUZ. SIGUE ENCENDÍA.',
  },
  emilio: {
    shade: '#321978',
    color: '#ffb627',
    title: ['¡MÁQUINA', 'A 180 BPM!'],
    ko: 'SE ACABÓ LA SESIÓN. EMPIEZA LA OBRA.',
  },
  juan: {
    shade: '#8e202d',
    color: '#ffb650',
    title: ['¡NO HAY JUEGO', 'PA NADIE, COMPI!'],
    ko: '¡EL QUE META LA MANO EN LA COMÍA LO MATO!',
  },
  churumbel: {
    shade: '#9d1c17',
    color: '#ffb329',
    title: ['¡ARRIBA', 'LAS CARAS!'],
    ko: '¡TE PARTO COMO UNA GAMBA!',
  },
  aj: {
    shade: '#164097',
    color: '#5bfff1',
    title: ['SOLO DE', 'BAJA MÉDICA'],
    ko: 'EL ÚNICO SANO ERA ANDRÉS',
  },
  seba: {
    shade: '#481485',
    color: '#45ffbd',
    title: ['DIEZ OYENTES', 'AL MES'],
    ko: '¡YA SON MAINSTREAM!',
  },
  pilar: {
    shade: '#98164f',
    color: '#ff91bc',
    title: ['GO, WENT…', '¡A SEPTIEMBRE!'],
    ko: 'NO REDONDEO.',
  },
  lazaro: {
    shade: '#9e1056',
    color: '#ffdc5d',
    title: ['BANGKOK', 'DE DESPEDIDA'],
    ko: '¡EN URNA ME CABES EN EL EQUIPAJE DE MANO!',
  },
  coca: {
    shade: '#5422b5',
    color: '#aaff53',
    title: ['¡MARÍA, LLÉVAME', 'A MARTE!'],
    ko: '¿QUIÉN HA PUESTO EL MAR EN MODO AVIÓN?',
  },
}
const unit = (v: number) => clamp(v, 0, 1)
const ease = (v: number) => 1 - (1 - unit(v)) ** 3
function rect(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function path(c: Pen, points: number[], paint: string, width = 0) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  if (width) {
    c.strokeStyle = paint
    c.lineWidth = width
    c.stroke()
  } else {
    c.closePath()
    c.fillStyle = paint
    c.fill()
  }
}
function caption(
  c: Pen,
  s: string,
  x: number,
  y: number,
  size: number,
  color = cream,
  max = 620,
  outline = 0,
) {
  c.save()
  c.translate(x, y)
  if (c.getTransform().a < 0) c.scale(-1, 1)
  if (outline) c.transform(1, 0, -0.13, 1, 0, 0)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif'
  c.lineJoin = 'round'
  if (outline) {
    c.lineWidth = outline
    c.strokeStyle = ink
    c.strokeText(s, 0, 3, max)
    c.strokeText(s, 0, 0, max)
  }
  c.fillStyle = color
  c.fillText(s, 0, 0, max)
  c.restore()
}
function rays(c: Pen, color: string, t: number, x: number, y: number) {
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 62; i++) {
    c.rotate(Math.PI / 31)
    const start = 75 + ((i * 97 + 4 * t) % 183)
    path(c, [start, 0, 760, -6 - (i % 4) * 7, 760, 9], color + (i % 3 ? '30' : '67'))
  }
  c.restore()
}
function shade(c: Pen, base: string, hot: string, x: number, y: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, 460)
  g.addColorStop(0, hot)
  g.addColorStop(0.52, base)
  g.addColorStop(1, ink)
  c.fillStyle = g
  const width = c.canvas.width / 2
  c.fillRect(320 - width / 2, 0, width, 360)
}
// Use the actual portrait and lockup in a moving diagonal panel. The text always reads left to right.
export function intro(c: Pen, art: Art, p: Fighter, t: number, width = 640) {
  const theme = p.profile.sprites
    ? {
        color: p.profile.ultimate.palette.primary,
        shade: '#17102f',
        title: [p.profile.moves.super.name.toUpperCase(), p.profile.title.toUpperCase()],
      }
    : themes[p.profile.rig]
  const open = Math.min(ease(t / 7), ease((R.freezeSuper - t) / 6))
  if (open <= 0) return
  const right = p.face < 0
  c.save()
  c.translate(320, 180)
  c.transform(1, -0.052, 0, 1, 0, 0)
  c.scale(1, open)
  c.translate(-320, -180)
  const left = 320 - width / 2
  rect(c, left - 8, 40, width + 16, 280, ink)
  rect(c, left - 8, 45, width + 16, 270, theme.color)
  c.beginPath()
  c.rect(left, 49, width, 262)
  c.clip()
  c.save()
  if (right) {
    c.translate(640, 0)
    c.scale(-1, 1)
  }
  shade(c, theme.shade, theme.color, 235, 174)
  if (!p.profile.sprites && p.profile.rig === 'coca') kaleidoscope(c, t, false)
  rays(c, theme.color, t * 2, 220, 176)
  for (let i = 0; i < 35; i++)
    rect(
      c,
      ((i * 133 + t * 17) % 900) - 220,
      48 + ((i * 53) % 260),
      20 + (i % 6) * 29,
      (i % 3) + 1,
      theme.color + '65',
    )
  const dx = -185 * (1 - ease(t / 10)) + t * 0.38
  c.translate(dx, 0)
  path(c, [-24, 45, 322, 45, 233, 320, -24, 320], ink)
  path(c, [-24, 45, 314, 45, 225, 320, -24, 320], theme.color)
  path(c, [-24, 45, 308, 45, 219, 320, -24, 320], ink)
  c.clip()
  const pic = art[p.profile.portrait]
  const size = 330 + t * 0.8
  c.drawImage(pic, -28 - t * 0.38, 28 - t * 0.24, size, size)
  c.restore()
  const x = (right ? 192 : 448) + (right ? -1 : 1) * 180 * (1 - ease(t / 10))
  c.save()
  c.translate(x, 0)
  rect(c, -84, 79, 168, 24, ink)
  caption(c, p.profile.name.toUpperCase(), 0, 91, 16, theme.color, 152)
  caption(c, theme.title[0], right ? -15 : 15, 151, 46, cream, 305, 7)
  caption(c, theme.title[1], right ? -3 : 3, 207, 48, theme.color, 322, 7)
  for (let j = 0; j < 3; j++)
    path(
      c,
      [
        -158 + j * 9,
        250 + j * 5,
        151 - j * 18,
        250 + j * 5,
        90 - j * 18,
        253 + j * 5,
        -159 + j * 9,
        253 + j * 5,
      ],
      j ? ink : cream,
    )
  c.restore()
  c.restore()
}

function cineFighter(
  c: Pen,
  art: Art,
  m: Match,
  id: number,
  pose: Pose,
  x: number,
  y: number,
  size: number,
  angle = 0,
  reverse = false,
) {
  const index = poses[pose]
  c.save()
  c.translate(x, y - size * 0.4)
  c.rotate(angle)
  if (reverse) c.scale(-1, 1)
  drawCel(c, art[palette(m.fighters, id)], index, -size / 2, -0.6 * size, size, size, pose === 'fail')
  c.restore()
}
function circle(c: Pen, x: number, y: number, r: number, paint: string) {
  c.fillStyle = paint
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fill()
}
function star(c: Pen, x: number, y: number, r: number, color: string) {
  const points = []
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      l = i % 2 ? r * 0.32 : r * (1 - (i % 8) * 0.07)
    points.push(x + Math.cos(a) * l, y + Math.sin(a) * l)
  }
  path(c, points, color)
}
function moon(c: Pen, t: number, art: Art) {
  for (let i = 0; i < 64; i++) {
    const x = (i * 163) % 640,
      y = (i * 93 + t * 0.56) % 350
    rect(c, x, y, 2, 2, i % 5 ? '#ffffffaf' : yellow)
  }
  for (let i = 0; i < 17; i++) {
    const y = 290 - ((i * 11) % 94) - i * 6
    rect(c, 20 + i * 38, y - 17, 2, 90, '#3ac9b565')
    rect(c, 16 + i * 38, y, 10, 42, '#3ac9b565')
  }
  c.save()
  c.translate(535, 86)
  c.scale(4, 4)
  vinyl(c, t * 0.43)
  c.restore()
  c.save()
  c.translate(-53 + ease(t / 16) * 18, 25 + 6 * Math.cos(t / 7))
  c.drawImage(art.broker, 0, 0, 276, 276)
  c.restore()
  for (let i = 0; i < 8; i++)
    stamp(c, i % 2 ? 'heart' : 'flower', 42 + i * 32, 276 - ((t * 2 + i * 57) % 121), 1.6)
  const chart = [140, 302, 252, 239, 302, 256, 389, 171, 433, 201, 544, 69, 505, 76, 544, 69, 541, 109]
  c.save()
  c.beginPath()
  c.rect(0, 0, 180 + ease(t / 24) * 395, 360)
  c.clip()
  path(c, chart, ink, 23)
  path(c, chart, '#32ffa7', 15)
  path(c, chart, '#e1fff0', 4)
  c.restore()
}
function hospital(c: Pen, t: number) {
  c.save()
  c.translate(-181, 0)
  rect(c, 224, 34, 385, 141, '#071522')
  for (let i = 0; i < 25; i++) rect(c, 236 + i * 15, 41, 1, 126, '#163847')
  for (let i = 0; i < 9; i++) rect(c, 232, 44 + i * 15, 370, 1, '#163847')
  const points = []
  for (let i = 0; i < 185; i++) {
    const n = (i + Math.floor(t * 3)) % 80
    const y = 109 - (n >= 22 && n <= 31 ? [3, 8, 2, -9, 16, 55, -29, -12, 6, 2][n - 22] : 0)
    points.push(238 + i, y)
  }
  path(c, points, '#61ffbb', 3)
  caption(c, '37,1°', 510, 94, 58, '#ff4960', 155)
  caption(c, 'CÓDIGO ROJO', 509, 141, 14, cream)
  stamp(c, 'fever', 263, 68, 2)
  c.restore()
  const e = ease((t - 11) / 17)
  for (let j = 0; j < 24; j++) {
    const x = 203 + e * (235 + j * 9),
      y = 211 + e * (((j * 73) % 175) - 85)
    path(c, [198, 207, x, y, x - 9, y + 8], j % 2 ? '#b0fffa93' : '#6cc7ffbc')
    if (j % 3 === 0) {
      c.save()
      c.translate(x, y)
      c.rotate(t / 7 + j)
      rect(c, -8, -9, 16, 18, '#fff')
      rect(c, -8, 2, 5, 7, '#aad4ff')
      c.restore()
    }
  }
  if (t >= 14) caption(c, '¡ACHÍS!', 322, 192, 41, cream, 152, 7)
}
function exam(c: Pen, t: number) {
  c.save()
  c.translate(422, 168)
  c.rotate(-0.08)
  rect(c, -143, -118, 294, 263, ink)
  rect(c, -148, -124, 294, 263, '#fff7dd')
  for (let j = 0; j < 10; j++) rect(c, -137, -66 + 20 * j, 275, 1, '#87aacc')
  rect(c, -112, -120, 1, 252, '#ff6875')
  caption(c, 'ENGLISH TEST', 1, -93, 22, ink)
  for (let j = 0; j < 4; j++) {
    const y = j * 40 - 54
    rect(c, -95, y, 155 - j * 17, 4, '#615a76')
    rect(c, -95, y + 10, 87 + j * 6, 3, '#615a76')
    if (t > j * 3) {
      path(c, [83, y - 8, 106, y + 16], '#ec174b', 5)
      path(c, [106, y - 8, 83, y + 16], '#ec174b', 5)
    }
  }
  c.restore()
}
function grade(c: Pen, t: number) {
  const s = 1 + 1.5 * (1 - ease((t - 10) / 6))
  c.save()
  c.translate(386, 189)
  c.rotate(-0.19)
  c.scale(s, s)
  c.strokeStyle = '#e81945'
  c.lineWidth = 7
  c.strokeRect(-95, -58, 190, 116)
  rect(c, -95, 26, 190, 32, '#e81945')
  caption(c, '4,9', 0, -13, 82, '#e81945')
  caption(c, 'SUSPENSO', 0, 41, 21, '#fff')
  c.restore()
}
function bangkok(c: Pen, art: Art, t: number) {
  // Mirror the velvet wings into the spare space on wide displays.
  const width = c.canvas.width / 2
  c.drawImage(art.bangkok, 0, 0, 640, 360)
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(320 + dir * 320, 0)
    c.scale(dir, 1)
    for (let x = 0; x < (width - 640) / 2; x += 116) {
      c.drawImage(art.bangkok, 0, 0, 87, 540, x, 0, 58, 360)
      c.save()
      c.translate(x + 116, 0)
      c.scale(-1, 1)
      c.drawImage(art.bangkok, 0, 0, 87, 540, 0, 0, 58, 360)
      c.restore()
    }
    c.restore()
    const foot = 320 + dir * (121 + 64 * Math.cos(t * 0.076))
    const light = 320 - dir * 200
    path(
      c,
      [light, 0, light + 14, 0, foot + 74, 310, foot - 74, 310],
      dir > 0 ? '#31afff39' : '#ff558a42',
    )
  }
  caption(c, 'BANGKOK', 320, 58, 23, yellow, 196, 4)
  caption(c, '★ LADYBOY CABARET ★', 320, 81, 14, cream, 216, 4)
  const offset = 103 + 55 * (1 - ease(t / 13)) + 21 * ease((t - 23) / 9)
  dancer(c, art.cabaret, 0, 380 - offset, 308, 242, 1, t - 15)
  dancer(c, art.cabaret, 1, 380 + offset, 308, 242, -1, t - 15)
}

function basicFare(c: Pen, t: number) {
  const arrive = ease((t - 33) / 12)
  c.save()
  c.translate(380, 309 - Math.sin(arrive * Math.PI) * 18)
  c.scale(arrive, arrive)
  // Gilded urn with a luggage tag, delivered on the last beat.
  path(c, [-22, -70, 22, -70, 18, -57, 30, -40, 15, -9, 21, 0, -21, 0, -15, -9, -30, -40, -18, -57], ink)
  path(c, [-15, -66, 15, -66, 12, -56, 25, -40, 11, -10, -11, -10, -25, -40, -12, -56], '#db8035')
  path(c, [-14, -52, 8, -52, 12, -37, 6, -14, -8, -14, -20, -39], yellow)
  rect(c, -19, -68, 38, 5, yellow)
  rect(c, -16, -7, 32, 4, yellow)
  circle(c, 0, -73, 5, yellow)
  rect(c, -18, -45, 36, 19, ink)
  caption(c, 'BKK', 0, -35, 12, cream)
  c.restore()
  c.save()
  c.translate(380, 166 - (1 - arrive) * 45)
  c.scale(0.78, 0.9)
  c.rotate(-0.06)
  rect(c, -105, -37, 210, 74, ink)
  rect(c, -102, -34, 204, 68, cream)
  caption(c, 'REPATRIACIÓN   6.000 €', 0, -16, 14, ink, 191)
  rect(c, -98, -3, 196, 33, '#aa103a')
  caption(c, 'EN URNA   19,99 €', 0, 14, 19, cream, 185)
  c.restore()
}
// The last croquette goes up on contact and lands back on the saucer.
function lastCroquette(c: Pen, t: number) {
  const u = unit((t - 15) / 33)
  c.save()
  c.translate(330, 290)
  for (const [dy, w, h, color] of [
    [4, 68, 16, ink],
    [0, 65, 15, '#79cee7'],
    [-4, 63, 13, cream],
    [-5, 48, 9, '#22799e'],
    [-5, 45, 7, '#c6eeff'],
  ] as const) {
    c.beginPath()
    c.ellipse(0, dy, w, h, 0, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  c.translate(-8 * Math.sin(u * Math.PI), -15 - 210 * 4 * u * (1 - u))
  c.rotate(u * 2 * Math.PI - 0.12)
  rect(c, -25, -9, 50, 18, ink)
  rect(c, -20, -13, 40, 26, ink)
  rect(c, -22, -6, 44, 12, '#b6511f')
  rect(c, -18, -10, 36, 19, '#e47b1a')
  rect(c, -17, -9, 33, 12, '#ffc038')
  for (let i = 0; i < 8; i++) rect(c, -16 + i * 4, ((i * 7) % 11) - 7, 3, 3, i % 2 ? '#a64b18' : cream)
  c.restore()
}
// A ceiling lamp swings after the punch but stubbornly stays on.
function lamp(c: Pen, t: number) {
  const age = Math.max(0, t - 15)
  c.save()
  c.translate(335, 0)
  c.rotate(-0.63 * Math.sin(age * 0.22) * Math.exp(-age * 0.026))
  rect(c, -3, 0, 6, 59, ink)
  rect(c, -13, 52, 26, 23, ink)
  rect(c, -10, 57, 20, 5, '#8dccde')
  rect(c, -10, 65, 20, 4, '#53849e')
  star(c, 0, 96, 44 + 5 * Math.sin(t * 0.38), yellow)
  circle(c, 0, 95, 24, ink)
  circle(c, 0, 95, 21, '#ffae14')
  circle(c, 0, 95, 16, '#fff789')
  path(c, [-6, 78, -3, 97, 5, 97, 7, 78], cream, 4)
  c.restore()
}

// Separate the casing and glove at the coil so the fist keeps its shape in flight.
function punchMachine(c: Pen, img: HTMLImageElement, t: number) {
  const u = ease((t - 9) / 6) * (1 - ease((t - 22) / 12))
  const origin = 218 + u * 5
  const lift = 8 * u
  const end = origin + 38 + 106 * u
  c.save()
  c.translate(0, -lift)
  // Include the raised fist above the spring socket.
  c.drawImage(img, 448, 7 * 224, 155, 130, origin - 176, -10, 223, 187)
  c.drawImage(img, 448, 7 * 224 + 130, 123, 94, origin - 176, 177, 177, 136)
  const coils: number[] = []
  for (let j = 0; j <= 128; j++)
    coils.push(
      origin + ((end - origin + 4) * j) / 128 - 5 * Math.sin((j * Math.PI) / 8),
      253 - (46 * j) / 128 + Math.cos((j * Math.PI) / 8) * 10,
    )
  path(c, coils, ink, 10)
  path(c, coils, '#987fa7', 6)
  path(c, coils, cream, 2)
  c.drawImage(img, 616, 7 * 224 + 134, 56, 70, end - 7, 143, 104, 130)
  c.restore()
}
function knockout(c: Pen, id: string, t: number) {
  const u = ease((t - 33) / 12)
  if (id === 'emilio') {
    c.save()
    c.translate(351, 161 - 45 * u)
    c.rotate(-0.11)
    rect(c, -90, -22, 180, 44, ink)
    rect(c, -87, -19, 174, 38, yellow)
    caption(c, 'FIN DE OBRA', 0, 1, 21, ink, 163, 0)
    c.restore()
  } else if (id === 'lazaro') {
    basicFare(c, t)
  } else if (id === 'pilar') {
    c.beginPath()
    c.ellipse(386, 189, 111, 75, -0.18, -Math.PI, Math.PI * (2 * u - 1))
    c.lineWidth = 5
    c.strokeStyle = '#e81945'
    c.stroke()
  } else if (id === 'seba') {
    star(c, 537, 82, 85 * (1 - u), cream)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      star(
        c,
        536 + Math.cos(a) * u * 68,
        80 + Math.sin(a) * u * 67,
        5 + Math.sin(t * 0.3 + j) * 2,
        yellow,
      )
    }
  } else if (id === 'aj') {
    c.save()
    c.translate(486, 109 - 111 * (1 - u))
    c.rotate(-0.11)
    rect(c, -95, -21, 190, 42, ink)
    rect(c, -92, -18, 184, 36, '#bd2145')
    caption(c, 'BAJA CONCEDIDA', 0, 0, 17)
    c.restore()
  } else if (id === 'coca') {
    c.save()
    c.translate(453, 106 - 92 * (1 - u))
    c.rotate(-0.08)
    rect(c, -89, -23, 178, 46, ink)
    caption(c, '4:20', 0, 1, 39, '#caff49')
    c.restore()
  }
}
export function revealAmount(t: number, length: number) {
  return Math.min(ease(t / 5), ease((length - t) / 7))
}
export function finale(
  c: Pen,
  art: Art,
  m: Match,
  f: NonNullable<Match['finale']>,
  fraction: number,
  shake: boolean,
  flash: boolean,
  reduced = false,
) {
  const t = f.age + fraction
  if (m.fighters[f.owner].sprites)
    return portableFinale(c, art, m, t, revealAmount(t, f.length), shake, flash, reduced)
  const p = m.players[f.owner],
    victim = 1 - f.owner,
    id = p.profile.rig,
    theme = themes[id]
  const launch = ease((t - 15) / 26),
    hit = unit((t - 15) / 12)
  c.save()
  // Wipe the complete scene so overlapping layers stay opaque.
  const reveal = revealAmount(t, f.length)
  const width = c.canvas.width / 2,
    left = 320 - width / 2
  c.beginPath()
  c.rect(left, 180 - 180 * reveal, width, 360 * reveal)
  c.clip()
  c.imageSmoothingEnabled = false
  if (p.face < 0) {
    c.translate(640, 0)
    c.scale(-1, 1)
  }
  const zoom = !reduced && p.profile.ultimate.cues.finisher.includes('zoom') ? 1 + 0.055 * ease(t / 20) + (shake && t >= 15 ? 0.04 * (1 - hit) : 0) : 1
  c.translate(320, 180)
  c.scale(zoom, zoom)
  c.translate(-320, -180)
  if (id !== 'coca' && id !== 'lazaro') {
    shade(c, theme.shade, theme.color, 410, 178)
    rays(c, theme.color, t, 420, 173)
  }
  let pose: Pose = 'upper',
    x = 136,
    y = 313,
    size = 253
  let tx = 438 + 107 * launch,
    ty = 296 - 77 * Math.sin(launch * Math.PI),
    angle = launch * 0.92,
    scale = 205
  if (id === 'fede') {
    pose = t < 8 ? 'chat' : t < 26 ? 'monologue' : 'argentina'
    size = 254
    x = 132
    tx = 425 + 88 * launch
    ty = 297 - 100 * Math.sin(launch * Math.PI)
    angle = launch * 1.26
    // A voice note whose peaks travel across the stage with the hit.
    for (let j = 0; j < 39; j++) {
      const h = 6 + (12 + 30 * Math.sin(j * 2.7) ** 2) * Math.sin(t * 0.26 - j * 0.4) ** 2
      const color = j / 39 < t / 16 ? cream : theme.color
      rect(c, 207 + j * 6, 166 - h, 5, h * 2, ink)
      rect(c, 208 + j * 6, 168 - h, 3, h * 2 - 4, color)
    }
  } else if (id === 'paco') {
    lamp(c, t)
    x = 119
    size = 284
    pose = t < 35 ? 'springBox' : 'victory'
    tx = 425 + 105 * launch
    ty = 302 - 121 * Math.sin(launch * Math.PI)
    angle = launch * 1.7
  } else if (id === 'emilio') {
    c.save()
    c.translate(0, 320)
    rave(c, t, true)
    c.restore()
    const drop = ease((t - 8) / 8)
    const retract = ease((t - 23) / 17)
    c.save()
    c.translate(21, 12)
    c.scale(2, 2)
    arm(
      c,
      -6,
      121,
      119,
      24,
      176 + 19 * drop - 62 * retract,
      25 + 53 * drop - 40 * retract,
      -0.23 - 0.5 * drop,
    )
    c.restore()
    x = 158
    size = 230
    pose = t < 15 ? 'mix' : t > 40 ? 'peace' : 'drop'
    tx = 421 + 120 * launch
    ty = 307 - 126 * Math.sin(Math.PI * launch)
    angle = launch * 1.6
  } else if (id === 'juan') {
    pose = t < 8 ? 'fedUp' : t < 15 ? 'angryWind' : t < 33 ? 'doublePalm' : 'idle'
    x = 225 + 83 * ease((t - 11) / 4) - 75 * ease((t - 29) / 5)
    size = 265
    tx = 405 + 123 * launch
    ty = 312 - 94 * Math.sin(launch * Math.PI)
    angle = launch * 1.4
  } else if (id === 'lazaro') {
    bangkok(c, art, t)
    pose = t < 11 ? 'code' : t < 29 ? 'board' : 'selfie'
    size = 202
    x = 113
    tx = 380
    const travel = unit((t - 15) / (f.ko ? 18 : 28))
    ty = f.ko ? 306 - 432 * travel : 306 - 120 * Math.sin(travel * Math.PI)
    angle = -travel * Math.PI * 2
    scale = 185 - (f.ko ? 80 * travel : 0)
  } else if (id === 'seba') {
    moon(c, t, art)
    pose = t < 11 ? 'headphones' : 'pressing'
    x = 253
    size = 208
    tx = 378 + 162 * launch
    ty = 300 - 201 * launch
    scale = 202 - 156 * launch
    angle = 6.4 * launch
  } else if (id === 'aj') {
    hospital(c, t)
    pose = t < 6 ? 'chord' : t < 13 ? 'inhale' : 'sneeze'
    x = 140
    tx = 472 + 35 * launch
    ty = 295 - 102 * Math.sin(launch * Math.PI)
    angle = launch * 0.95
  } else if (id === 'pilar') {
    exam(c, t)
    pose = t < 8 ? 'marking' : t < 15 ? 'order' : 'fail'
    tx = 497 + 38 * launch
    ty = 294 + 18 * launch
    scale = 195 - 64 * launch
    angle = 0
  } else if (id === 'churumbel') {
    pose = t < 9 ? 'aim' : t < 15 ? 'cocked' : t < 30 ? 'doubleShot' : t < 40 ? 'recoil' : 'cheer'
    size = 268
    x = 151
    tx = 426 + 95 * launch
    ty = 304 - 111 * Math.sin(launch * Math.PI)
    angle = launch * 2.4
    if (t >= 15 && t < 30) {
      const power = 1 - (t - 15) / 15
      path(c, [252, 175, 484, 153, 476, 199], yellow + 'b0')
      path(c, [252, 175, 490, 171, 480, 184], cream)
      star(c, 259, 175, 55 * power, yellow)
      star(c, 259, 175, 34 * power, cream)
    }
  } else {
    kaleidoscope(c, t, shake)
    bigLeaf(c, t, f.ko)
    pose = t < 11 ? 'drag' : t < 29 ? 'puff' : 'chair'
    x = 114
    size = 208
    y = 298 + 6 * Math.cos(t / 7)
    tx = 471 + 41 * launch + Math.cos(t * 0.17) * 16
    ty = 287 - 82 * Math.sin(launch * Math.PI) - 26 * Math.sin(t * 0.15)
    angle = launch * 6.28
    scale = 191 - 32 * launch
  }
  if (!reduced && t < 15) {
    c.save()
    c.globalAlpha = 0.6
    paintCue(c, art, m, p, 'charge', x + 55, y - 120, t, flash, 1)
    c.restore()
  }
  const extend = id === 'paco' && t >= 9 && t < 35
  if (!reduced && t >= 10 && t < 25 && (id === 'churumbel' || id === 'juan')) {
    for (let i = 3; i > 0; i--) {
      c.save()
      c.globalAlpha = 0.35 / i
      cineFighter(c, art, m, f.owner, pose, x - i * 17, y + i * 2, size)
      c.restore()
    }
  }
  if (!extend) cineFighter(c, art, m, f.owner, pose, x + 12 * Math.sin(hit * Math.PI), y, size)
  if (t >= 15 && t < 27) {
    const impactX = id === 'lazaro' ? 380 : 423
    star(c, impactX, 183, 146 * (1 - hit), theme.color)
    if (flash) star(c, impactX, 183, 110 * (1 - hit), cream)
  }
  const fallen = f.ko && launch > 0.94 && !['seba', 'coca', 'lazaro'].includes(id)
  cineFighter(c, art, m, victim, fallen ? 'ko' : 'hurt', tx, ty, scale, fallen ? 0 : angle, true)
  finishCue(c, art, m, t, flash, reduced)
  if (id === 'paco' && t >= 15 && t < 30 && !reduced) {
    c.save()
    c.globalAlpha = 0.86 * (1 - ease((t - 19) / 11))
    rect(c, left, -24, width, 420, '#050417')
    c.filter = 'brightness(0)'
    cineFighter(c, art, m, victim, 'hurt', tx, ty, scale, angle, true)
    c.filter = 'none'
    star(c, 423, 183, 28 + 8 * hit, cream)
    c.restore()
  }
  if (id === 'aj' && t >= 15 && t < 38 && !reduced) {
    for (let i = 0; i < 14; i++) {
      const drift = (t - 15) * (10 + ((i * 11) % 14))
      c.save()
      c.translate(185 + drift, 145 + (i % 2 ? 1 : -1) * drift * (i % 7) * 0.09)
      c.rotate(i + t * 0.24)
      rect(c, -7, -4, 14, 9, cream)
      rect(c, -6, 1, 7, 2, '#9ccde2')
      c.restore()
    }
  }
  if (extend) punchMachine(c, art[palette(m.fighters, f.owner)], t)
  if (id === 'paco' && t >= 15 && t < 34) caption(c, '¡CLIC!', 238, 57, 34, yellow, 132, 6)
  if (id === 'juan') {
    lastCroquette(c, t)
    if (t >= 15 && t < 33) caption(c, '¡PLAS!', 442, 78, 42, yellow, 179, 6)
    if (t >= 38 && f.ko) caption(c, 'LA ÚLTIMA ES MÍA', 338, 83, 27, cream, 324, 5)
  }
  if (id === 'fede') {
    c.save()
    c.translate(335, 83)
    if (p.face < 0) c.scale(-1, 1)
    rect(c, -102, -21, 204, 42, ink)
    rect(c, -99, -18, 198, 36, theme.color)
    caption(c, t < 28 ? '▶  47:32   ×2' : '¿ME SEGUÍS?', 0, 0, 22, ink, 180, 0)
    c.restore()
  }
  if (id === 'seba') {
    c.save()
    c.translate(335, 65)
    if (p.face < 0) c.scale(-1, 1)
    rect(c, -101, -27, 202, 54, ink)
    rect(c, -98, -24, 196, 48, '#502068')
    caption(c, t < 15 ? '10 OYENTES' : '11 OYENTES', 0, -10, 15, '#7effce', 176, 0)
    caption(c, t < 15 ? 'MI GRUPO FAVORITO' : '¡SE HAN VENDIDO!', 0, 9, 18, cream, 185, 0)
    c.restore()
  }
  if (id === 'pilar' && t >= 10) grade(c, t)
  if (id === 'churumbel' && t >= 15) {
    const pop = ease((t - 15) / 5)
    boom(c, 355, 93 + 9 * (1 - pop), pop * (1.55 + 0.25 * (1 - hit)))
  }
  if (f.ko && t >= 33) knockout(c, id, t)
  if (t > 15)
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4,
        r = (t - 15) * (2 + (j % 7))
      rect(
        c,
        (id === 'lazaro' ? 380 : 421) + r * Math.cos(a),
        177 + r * Math.sin(a) + (t - 15) ** 2 * 0.038,
        4 + (j % 5),
        4,
        j % 2 ? theme.color : cream,
      )
    }
  c.restore()
  c.save()
  c.beginPath()
  c.rect(left, 180 - 180 * reveal, width, 360 * reveal)
  c.clip()
  rect(c, left, 0, width, 15, ink)
  rect(c, left, 323, width, 37, ink)
  rect(c, left, 323, width, 2, theme.color)
  if (f.ko && t >= 33) {
    const s = 1 + 0.8 * (1 - ease((t - 33) / 6))
    c.save()
    c.translate(p.face < 0 ? 528 : 112, 247)
    c.rotate(-0.13)
    c.scale(s, s)
    caption(c, 'K.O.', 0, 0, 75, yellow, 195, 11)
    c.restore()
  }
  caption(c, f.ko ? theme.ko : p.moves.super.name.toUpperCase(), 320, 342, 18, theme.color, 573)
  c.restore()
}
