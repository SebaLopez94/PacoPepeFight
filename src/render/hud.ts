import type { Fighter, Match } from '../combat/combat.ts'
import { arenas, clamp, rules as R } from '../core/content.ts'
import { conditions } from '../combat/styles.ts'
import { pedometer } from '../fighters/aj.ts'
import { travelBonus } from '../fighters/lazaro.ts'
import { interest } from '../fighters/seba.ts'
import { report } from '../fighters/pilar.ts'
import { patience } from '../fighters/juan.ts'
import { beach } from '../fighters/coca.ts'
import { chamuyo } from '../fighters/fede.ts'
import { hydraulicBonus } from '../fighters/emilio.ts'
import { ComboReadout, comboLine, roundLine, side } from './ringside.ts'
import { guardLimit } from '../combat/defense.ts'

type Pen = CanvasRenderingContext2D
type Paint = string | CanvasGradient
type Arena = (typeof arenas)[number]
const ink = '#0b0821',
  paper = '#fff8df',
  gold = '#ffdb42'
const teams = ['#ff5939', '#45daff']
const shadows = ['#9e2039', '#2555af']
const heavy = 'Impact, "Arial Black", sans-serif'
const body = 'Arial, sans-serif'
const local = (i: number, x: number) => (i ? R.width - x : x)
const align = (i: number) => (i ? 'right' : 'left')

function shape(c: Pen, color: Paint, points: number[], stroke = 0, border = ink) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let n = 2; n < points.length; n += 2) c.lineTo(points[n], points[n + 1])
  c.closePath()
  if (stroke) {
    c.lineWidth = stroke
    c.strokeStyle = border
    c.stroke()
  }
  c.fillStyle = color
  c.fill()
}
function ribbon(c: Pen, x: number, y: number, w: number, h: number, fill: Paint, stroke = 0, skew = 5) {
  shape(c, fill, [x + skew, y, x + w, y, x + w - skew, y + h, x, y + h], stroke)
}
function gradient(
  c: Pen,
  y: number,
  h: number,
  top: string,
  light: string,
  base: string,
  bottom: string,
) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, top)
  g.addColorStop(0.47, light)
  g.addColorStop(0.48, base)
  g.addColorStop(1, bottom)
  return g
}
function barPaints(c: Pen) {
  return {
    low: gradient(c, 0, 15, '#ffb35a', '#ff6b39', '#ff4832', '#cf1435'),
    life: gradient(c, 0, 15, '#fff78c', '#ffdf38', '#ffca21', '#ffa312'),
    clock: gradient(c, 10, 30, '#fffef6', '#fffdd1', '#ffe976', '#ffb627'),
    full: gradient(c, 0, 12, '#fffda2', '#ffe451', '#ffc213', '#ff8d0b'),
    energy: teams.map((color, i) => gradient(c, 0, 12, paper, color, color, shadows[i])),
  }
}
type Paints = ReturnType<typeof barPaints>
function face(c: Pen, i: number) {
  c.save()
  if (i) {
    c.translate(R.width, 0)
    c.scale(-1, 1)
  }
}
function type(
  c: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  color: Paint,
  max: number,
  anchor: CanvasTextAlign = 'center',
  display = false,
  outline = 0,
) {
  c.save()
  c.translate(x, y)
  if (display) c.transform(1, 0, -0.12, 1, 0, 0)
  c.textAlign = anchor
  c.font = display ? size + 'px ' + heavy : '900 ' + size + 'px ' + body
  if (outline) {
    c.strokeStyle = ink
    c.lineWidth = outline
    c.strokeText(text, 0, 0, max)
  }
  c.fillStyle = color
  c.fillText(text, 0, 0, max)
  c.restore()
}

function passive(p: Fighter): [string, number, number] {
  switch (p.profile.ability) {
    case 'interest':
      return ['INTERÉS COMPUESTO  +' + Math.round((interest(p.combo) - 1) * 100) + ' %', p.combo, 5]
    case 'chamuyo':
      return ['CHAMUYO  ·  +' + chamuyo.energy + ' AL PROVOCAR DE CERCA', 0, 0]
    case 'patent':
      return ['INVENTOS  ' + p.inventions.size + ' / 3', p.inventions.size, 3]
    case 'diesel':
      return ['HORAS EXTRA  ·  +' + hydraulicBonus + ' ENERGÍA', 0, 0]
    case 'travel':
      return ['CRUCES  ' + p.trips + '  ·  +' + travelBonus + ' ENERGÍA', 0, 0]
    case 'steps':
      return [
        p.boosted ? '20.000 PASOS · +25 % VEL.' : p.steps.toLocaleString('de-DE') + ' / 20.000 PASOS',
        p.steps,
        pedometer.goal,
      ]
    case 'patience': {
      const left = patience.hits - p.patienceHits
      return p.angry
        ? ['¡CABREO!  +15 %  ·  ' + Math.ceil(p.temper / R.hz) + ' s', p.temper, patience.duration]
        : ['PACIENCIA  ' + left + ' / ' + patience.hits, left, patience.hits]
    }
    case 'discipline':
      return ['AVISOS  ' + p.warnings + ' / ' + report.warnings, p.warnings, report.warnings]
    case 'afk':
      return [
        p.resting
          ? p.energy === R.maxEnergy
            ? 'AFK · AL 100 %'
            : 'AFK · +10 ENERGÍA/S'
          : 'AFK EN LA PLAYA',
        p.idleTicks,
        beach.delay,
      ]
    case 'rage':
      return [p.rage ? '¡FURIA!  +15 % DAÑO' : 'FURIA AL BAJAR DEL 30 %', 0, 0]
  }
}

function status(c: Pen, p: Fighter, m: Match, img: HTMLImageElement, trail: number, paints: Paints) {
  const i = p.id,
    tint = teams[i],
    low = p.hp <= R.life * 0.25
  const tag = side(m, i),
    cpu = tag === 'CPU'
  const [originalDetail, value, limit] = passive(p)
  const detail = p.profile.sprites
    ? p.profile.passive.toUpperCase() + (limit ? ' · ' + Math.round(value) + ' / ' + limit : '')
    : originalDetail
  const hot = p.rage || p.boosted || p.resting
  const edge = hot ? gold : '#a9f6fc'
  const wins = m.mode === 'training' ? 0 : m.settings.wins
  face(c, i)
  // Three planes, from the recessed name plate up to the enamel portrait rim.
  shape(c, ink, [39, 7, 271, 7, 286, 23, 282, 44, 260, 44, 253, 59, 39, 59], 4)
  shape(c, '#27244b', [53, 9, 270, 9, 284, 24, 49, 24])
  shape(c, tint, [53, 8, 270, 8, 272, 10, 53, 10])
  ribbon(c, 54, 10, cpu ? 42 : 31, 14, tint)
  for (let k = 0; k < wins; k++) {
    const x = 263 - 14 * k,
      won = k < m.score[i]
    shape(c, won ? gold : '#5c567f', [x, 11, x + 6, 17, x, 23, x - 6, 17], 2)
    shape(c, won ? '#fffbd1' : '#17152f', [x, 13, x + 3.5, 17, x, 20.5, x - 3.5, 17])
  }
  shape(c, '#817da3', [50, 25, 287, 25, 281, 43, 50, 43])
  shape(c, '#331a3a', [51, 26.5, 285, 26.5, 280, 41.5, 51, 41.5])
  c.save()
  c.clip()
  c.translate(0, 26.5)
  c.transform(1, 0, -1 / 3, 1, 0, 0)
  const start = 59,
    span = 226,
    fill = (span * p.hp) / R.life
  c.fillStyle = '#ff493e'
  c.fillRect(start, 0, (span * trail) / R.life, 15)
  c.fillStyle = low ? paints.low : paints.life
  c.fillRect(start, 0, fill, 15)
  c.fillStyle = '#fffee2b8'
  c.fillRect(start, 0, fill, 1.5)
  if (fill > 1) c.fillRect(start + fill - 1, 0, 1, 15)
  c.fillStyle = '#24102958'
  for (let k = 1; k < 10; k++) c.fillRect(start + (span * k) / 10, 0, 0.8, 15)
  c.restore()
  if (limit) {
    const count = limit <= 5 ? limit : 1
    for (let k = 0; k < count; k++) {
      const len = 51 / count
      ribbon(c, 195 + len * k, 48, len - 1, 6, '#3a3559', 0, 2)
      const portion = clamp((value / limit) * count - k, 0, 1)
      if (portion)
        ribbon(c, 195 + len * k, 48, (len - 1) * portion, 6, edge, 0, Math.min(2, (portion * len) / 2))
    }
  } else for (let j = 0; j < 3; j++) ribbon(c, 229 + j * 6, 48, 6, 6, tint, 0, 3)
  // All portrait originals look right except Emilio.
  shape(c, shadows[i], [9, 17, 18, 7, 62, 7, 55, 53, 49, 61, 9, 61], 5)
  shape(c, tint, [9, 15, 17, 6, 61, 6, 54, 52, 48, 59, 9, 59])
  shape(c, ink, [11, 16, 18, 9, 58, 9, 52, 51, 47, 56, 11, 56], 1)
  c.save()
  c.clip()
  if (!p.profile.sprites && p.profile.rig === 'emilio') {
    c.translate(69, 0)
    c.scale(-1, 1)
  }
  c.drawImage(img, 0, 6, 68, 68)
  c.restore()
  shape(c, paper, [9, 15, 17, 6, 40, 6, 19, 8])
  c.restore()
  type(c, tag, local(i, cpu ? 77 : 71), 21.5, 10.5, ink, cpu ? 26 : 17)
  type(
    c,
    p.profile.name.toUpperCase(),
    local(i, cpu ? 99 : 88),
    23,
    15.5,
    paper,
    172 - (cpu ? 11 : 0) - 14 * wins,
    align(i),
    true,
  )
  type(c, detail, local(i, 61), 55, 10.5, hot ? gold : paper, limit ? 128 : 164, align(i))
  if (m.phase === 'playing' && (p.backing || p.guard || p.guardWear || p.guardBroken)) {
    const remaining = p.guardBroken ? 0 : 1 - p.guardWear / guardLimit
    const color = remaining < 0.3 ? '#ff6045' : remaining < 0.55 ? gold : '#79f8ea'
    face(c, i)
    ribbon(c, 54, 59, 126, 12, ink, 0, 3)
    ribbon(c, 103, 62, 70, 5, '#4c3a58', 0, 1)
    if (remaining > 0) ribbon(c, 103, 62, 70 * remaining, 5, color, 0, 1)
    c.restore()
    const guard = p.guardBroken ? 'ROTA' : p.backing || p.guard ? (p.low ? 'BAJA' : 'ALTA') : 'GUARDIA'
    type(c, guard, local(i, 79), 68, 9, color, 39)
  }
}

function timer(c: Pen, m: Match, paints: Paints) {
  const practice = m.mode === 'training',
    secs = Math.ceil(m.clock / R.hz)
  const urgent = !practice && secs <= 10
  const rim = urgent ? '#ff573b' : gold
  for (let i = 0; i < 2; i++) {
    face(c, i)
    for (let k = 0; k < 3; k++) {
      const x = 272 + k * 5
      shape(
        c,
        k === 0 ? rim : '#f35228',
        [x, 8 + 5 * k, 306, 8 + 5 * k, 306, 12 + 5 * k, x + 4, 12 + 5 * k],
        2,
      )
    }
    c.restore()
  }
  shape(c, rim, [298, 5, 342, 5, 354, 16, 346, 49, 339, 57, 301, 57, 294, 49, 286, 16], 5)
  shape(c, '#191537', [299, 7, 341, 7, 351, 17, 345, 43, 295, 43, 289, 17], 2)
  shape(c, '#302953', [300, 8, 340, 8, 350, 17, 348, 24, 292, 24, 290, 17])
  const color = urgent ? '#ff825b' : paints.clock
  type(
    c,
    practice ? '∞' : String(secs).padStart(2, '0'),
    320,
    39,
    practice ? 39 : 37,
    color,
    50,
    'center',
    !practice,
    3,
  )
  type(c, practice ? 'LIBRE' : 'R ' + m.round, 320, 54, 10.5, ink, 39)
}

function energy(
  c: Pen,
  p: Fighter,
  m: Match,
  key: string,
  paints: Paints,
  tick: number,
  follow: string | undefined,
  route?: string[],
) {
  const i = p.id,
    full = p.energy === R.maxEnergy,
    color = full ? gold : teams[i]
  const practice = m.mode === 'training',
    cpu = m.mode === 'cpu' && i === 1
  const w = practice ? 149 : 180,
    bar = w - 25
  face(c, i)
  shape(c, ink, [9, 323, 17, 316, w, 316, w + 11, 335, w + 4, 352, 9, 352], 3)
  shape(c, '#302a51', [13, 324, 20, 318, w - 1, 318, w + 6, 334, 13, 334])
  shape(c, color, [9, 323, 17, 316, 37, 316, 24, 350, 9, 350])
  shape(c, ink, [22, 319, 17, 334, 22, 334, 17, 347, 31, 329, 25, 329, 30, 319])
  c.save()
  c.translate(32, 336)
  c.transform(1, 0, -0.35, 1, 0, 0)
  c.fillStyle = '#484369'
  c.fillRect(0, 0, bar, 12)
  c.fillStyle = full ? paints.full : paints.energy[i]
  c.fillRect(0, 0, (bar * p.energy) / R.maxEnergy, 12)
  c.fillStyle = ink
  for (let j = 1; j < 4; j++) c.fillRect((bar * j) / 4 - 1, 0, 2, 12)
  if (full && m.phase === 'playing' && m.settings.flashes) {
    const dx = ((tick * 2 + i * 38) % (bar + 160)) - 24
    c.beginPath()
    c.rect(0, 0, bar, 12)
    c.clip()
    c.fillStyle = '#fff9'
    c.fillRect(dx, 0, 3, 12)
    c.fillRect(dx + 6, 0, 10, 12)
  }
  c.restore()
  if (full && !cpu) ribbon(c, w - 30, 319, 30, 14, gold)
  c.restore()
  type(
    c,
    full ? '¡DEFINITIVO!' : 'ENERGÍA',
    local(i, 40),
    331,
    14,
    full ? gold : paper,
    w - 74,
    align(i),
    true,
  )
  if (full && !cpu) type(c, key, local(i, w - 15), 330, 11, ink, 21)
  if (!full)
    type(c, Math.floor(p.energy) + '%', local(i, w - 4), 331, 11, color, 40, i ? 'left' : 'right')
  if (practice && follow && m.players[1 - i].condition?.kind === p.style.kind) {
    const x = i ? 359 : 163
    ribbon(c, x, 296, 118, 20, ink, 2)
    type(c, 'REMATE · ' + follow, x + 59, 310, 12, p.style.color, 108)
  }
  if (practice && route) {
    const x = i ? 359 : 163,
      step = 118 / route.length
    // Count only consecutive commands that actually match the displayed route.
    // A buffered command isn't a hit until the combat simulation confirms it.
    let accepted = p.progress
    const sequence = p.style.route
    if (
      p.action &&
      p.action.age < p.moves[p.action.key].start + p.moves[p.action.key].active &&
      p.action.lastHit < 0 &&
      p.action.key === sequence[accepted]
    )
      accepted++
    if (p.pending && p.pending.key === sequence[accepted]) {
      accepted++
      if (p.pending.next && p.pending.next.key === sequence[accepted]) accepted++
    }
    route.forEach((v, k) => {
      const done = k < p.progress || (p.signatureTime > 48 && !p.progress && !accepted)
      const color = done ? '#167d67' : k < accepted ? '#58e6ff' : k === accepted ? gold : ink
      ribbon(c, x + step * k, 325, step - 1, 24, color, 2)
      type(c, v, x + step * (k + 0.5), 341, 12, !done && k <= accepted ? ink : paper, step - 7)
    })
  }
  if (m.phase !== 'playing' || !p.condition) return
  const s = p.condition,
    info = m.fighters[1 - i].style ?? conditions[s.kind],
    x = i ? 482 : 9
  ribbon(c, x, 292, 149, 20, ink, 2)
  c.fillStyle = info.color
  c.fillRect(x + 2, 310, (142 * s.left) / s.life, 2)
  type(
    c,
    info.label + (s.kind === 'cold' ? ' ×' + s.level : ''),
    x + 10,
    306,
    11,
    info.color,
    106,
    'left',
  )
  type(c, Math.ceil(s.left / R.hz) + ' s', x + 138, 306, 11, paper, 24, 'right')
}

function callout(c: Pen, p: Fighter, hits: number, talking: boolean) {
  const i = p.id
  const label = p.payoffTime
    ? '★ ' + p.style.payoff
    : p.signatureTime
      ? '★ ' + p.style.name
      : p.labelTime
        ? p.label
        : p.riposte
          ? '¡Contraataca!'
          : ''
  if (!label && !hits && !p.progress) return
  const y = talking ? 257 : 69
  const tint = p.signatureTime || p.payoffTime ? p.style.color : teams[i]
  const message =
    hits && !p.signatureTime && !p.payoffTime && !p.combo && !p.action ? comboLine(p, hits) : label
  const start = hits ? 100 : 10
  c.save()
  c.font = '15px ' + heavy
  const w = Math.min(283 - start, Math.ceil(c.measureText(message.toUpperCase()).width) + 22)
  face(c, i)
  if (message) {
    ribbon(c, start, y, w, 21, ink, 3)
    ribbon(c, start, y, 9, 21, tint)
  }
  if (hits) {
    ribbon(c, 9, y - 2, 89, 25, ink, 4)
    ribbon(c, 9, y - 4, 89, 25, gold, 2)
  }
  if (p.progress) {
    for (let k = 0; k < p.style.route.length; k++)
      ribbon(c, 11 + k * 20, y + 25, 19, 4, k < p.progress ? p.style.color : '#474167', 2, 2)
  }
  c.restore()
  if (hits) type(c, hits + ' GOLPES', local(i, 53), y + 16, 18, ink, 78, 'center', true)
  if (message)
    type(
      c,
      message.toUpperCase(),
      local(i, start + w / 2 + i * -2 + 1),
      y + 16,
      15,
      p.signatureTime || p.payoffTime ? tint : paper,
      w - 15,
      'center',
      true,
    )
  c.restore()
}

function speech(c: Pen, m: Match) {
  const people = m.players.filter((p) => p.speechTime).sort((a, b) => a.x - b.x)
  c.save()
  c.font = '900 14px ' + body
  const both = people.length === 2
  const captions = people.map((p) => {
    const lines = p.speech.split('\n')
    const width = clamp(
      Math.max(...lines.map((line) => Math.ceil(c.measureText(line).width))) + 26,
      104,
      both ? 300 : 366,
    )
    return { p, lines, width, x: clamp(p.x - width / 2, 10, 630 - width) }
  })
  if (both) {
    const [a, b] = captions
    if (a.x + a.width + 12 > b.x) {
      const mid = clamp((a.p.x + b.p.x) / 2, a.width + 16, 624 - b.width)
      a.x = mid - 6 - a.width
      b.x = mid + 6
    }
  }
  for (const { p, lines, width: w, x } of captions) {
    const h = 32 + (lines.length - 1) * 17
    const y = clamp(p.y - (p.low ? 137 : 182) - h, 80, 170)
    const tip = clamp(p.x - x, 4, w - 4),
      stem = clamp(tip - p.face * 12, 18, w - 18)
    const points = [
      8,
      0,
      w - 8,
      0,
      w,
      8,
      w,
      h - 8,
      w - 8,
      h,
      stem + 8,
      h,
      tip,
      h + 12,
      stem - 8,
      h,
      8,
      h,
      0,
      h - 8,
      0,
      8,
    ]
    c.save()
    c.globalAlpha = Math.min(1, p.speechTime / 9)
    c.translate(Math.round(x), Math.round(y))
    c.translate(1, 3)
    shape(c, teams[p.id], points, 5)
    c.translate(-1, -3)
    shape(c, paper, points, 3)
    const tag = side(m, p.id) + '  /  ' + p.profile.name.toUpperCase()
    c.font = '11px ' + heavy
    const tw = Math.min(w - 12, c.measureText(tag).width + 17)
    const tx = p.id ? w - 8 - tw : 8
    ribbon(c, tx, -12, tw, 15, teams[p.id], 3)
    type(c, tag, tx + tw / 2, -0.5, 11, ink, tw - 12, 'center', true)
    lines.forEach((line, k) => type(c, line, w / 2, 22 + k * 17, 14, ink, w - 20))
    c.restore()
  }
  c.restore()
}

// Short title splashes share the gold bevel and red wings of the title screen.
function splash(c: Pen, title: string, y: number, size: number, age: number, subtitle: string) {
  c.save()
  c.translate(320, y)
  const scale = 1 - 0.28 * (1 - clamp(age / 6, 0, 1)) ** 2
  c.scale(scale, scale)
  c.rotate(-0.048)
  c.font = size + 'px ' + heavy
  const half = Math.min(153, c.measureText(title).width / 2) + 11
  for (const d of [1, -1]) {
    c.save()
    c.scale(d, 1)
    for (let k = 0; k < 3; k++) {
      const t = size * (-0.51 + k * 0.18)
      shape(
        c,
        k === 0 ? gold : '#ff4921',
        [
          half - 10,
          t,
          half + size * (0.94 - k * 0.22),
          t,
          half + size * (0.79 - k * 0.22),
          t + size * 0.12,
          half - 10,
          t + size * 0.12,
        ],
        4,
      )
    }
    c.restore()
  }
  const paint = gradient(c, -size * 0.75, size * 0.8, '#ffffe2', '#ffe049', '#ffc620', '#ff6914')
  type(c, title, 0, 5, size, '#da2920', 306, 'center', true, 8)
  type(c, title, 0, 0, size, paint, 306, 'center', true, 4)
  if (subtitle) {
    c.font = '900 13px ' + body
    const w = clamp(c.measureText(subtitle).width + 36, 123, 340)
    ribbon(c, -w / 2, 12, w, 23, ink, 3)
    ribbon(c, -w / 2, 12, 10, 23, gold)
    ribbon(c, w / 2 - 10, 12, 10, 23, gold)
    type(c, subtitle, 0, 29, 13, paper, w - 26)
  }
  c.restore()
}

export function roundIntro(c: Pen, m: Match, arena: Arena) {
  c.save()
  c.lineJoin = 'round'
  const decider = m.score.every((s) => s === m.settings.wins - 1) && m.round > 1
  splash(c, decider ? 'RONDA FINAL' : 'RONDA ' + m.round, 59, 43, m.age, arena.name.toUpperCase())
  c.restore()
}
export class FightHud {
  private paints?: Paints
  private combos = [new ComboReadout(), new ComboReadout()]
  private round = 0
  draw(
    c: Pen,
    m: Match,
    art: Record<string, HTMLImageElement>,
    arena: Arena,
    life: number[],
    keys: string[][],
    follow: string[],
    special: string[],
    pause: string,
    casting: boolean,
    fraction: number,
    energyScale = 1,
  ) {
    const paints = (this.paints ??= barPaints(c))
    c.save()
    c.lineJoin = 'round'
    if (this.round !== m.round) {
      this.combos = [new ComboReadout(), new ComboReadout()]
      this.round = m.round
    }
    const talking = m.phase === 'playing' && !casting && m.players.some((p) => p.speechTime)
    for (const p of m.players) {
      const i = p.id
      status(c, p, m, art[p.profile.portrait], life[i], paints)
      if (energyScale < 1) {
        c.save()
        c.translate(320 * (1 - energyScale), 0)
        c.scale(energyScale, 1)
      }
      energy(c, p, m, special[i], paints, m.tick + (m.freeze ? 0 : fraction), follow[i], keys[i])
      if (energyScale < 1) c.restore()
      if (m.phase === 'playing') {
        const count = this.combos[i]
        count.update(p, m.tick)
        if (!casting) callout(c, p, count.hits, talking)
      }
    }
    timer(c, m, paints)
    const training = m.mode === 'training'
    if (pause) {
      ribbon(c, training ? 286 : 274, 330, training ? 68 : 92, 17, '#0b0821ec', 2)
      type(c, training ? pause : pause + '  PAUSA', 320, 342, 10, paper, training ? 58 : 80)
    }
    if (talking) speech(c, m)
    if (m.phase === 'intro') splash(c, '¡AL LÍO!', 167, 65, m.age - 89, '')
    if (m.phase === 'outro' && (!m.players.some((p) => !p.hp) || m.age >= 26)) {
      const title = m.winner < 0 ? 'EMPATE' : m.clock === 0 ? '¡TIEMPO!' : 'K.O.'
      // Leave both faces and the victory prop clear after the initial splash.
      const progress = clamp((m.age + fraction - 40) / 18, 0, 1)
      const u = progress * progress * (3 - 2 * progress)
      c.save()
      c.translate(320, 143 - 47 * u)
      c.scale(1 - 0.35 * u, 1 - 0.35 * u)
      c.translate(-320, -143)
      splash(c, title, 143, 67, m.age - (m.clock ? 26 : 0), roundLine(m, arena.image))
      if (m.winner >= 0 && m.age >= 40) {
        const champ = side(m, m.winner) + '  /  ' + m.fighters[m.winner].name.toUpperCase()
        ribbon(c, 217, 194, 206, 25, teams[m.winner], 5)
        type(c, 'GANA ' + champ, 320, 213, 17, ink, 186, 'center', true)
      }
      c.restore()
    }
    c.restore()
  }
}
