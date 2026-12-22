import { cab, arm } from './excavator.ts'
import { drawCel } from '../../animation/sprites.ts'
import { clamp, poses, palette } from '../../core/content.ts'
import type { Pose } from '../../core/content.ts'
import type { Fighter, Match } from '../../combat/combat.ts'
import { stamp } from './stickers.ts'
import { drone } from './drone.ts'
type Pen = CanvasRenderingContext2D
type Art = Record<string, HTMLImageElement>
const ink = '#100c29',
  cream = '#fff4d7'
const ease = (t: number) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}
const lines: Record<string, string> = {
  churumbel: '¡Arriba las caras!',
  aj: '¿Se me oye? ¿Se me ve?',
  coca: 'Esta sombra estaba cogida.',
  seba: 'Solo traigo equipaje de mano.',
  pilar: '¿Presente? Ya veremos.',
  emilio: '¡Abrid paso, que traigo máquina!',
  fede: '¡Un aplauso para el asador!',
  paco: '¿Y el freno dónde lo puse?',
  juan: '…',
  lazaro: '¿Dónde se aparca esto?',
}
function block(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}
function shape(c: Pen, points: number[], paint: string) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = paint
  c.fill()
}
function label(c: Pen, s: string, x: number, y: number, size: number, color: string, max = 228) {
  c.save()
  c.translate(x, y)
  if (c.getTransform().a < 0) c.scale(-1, 1)
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + size + 'px Arial, sans-serif'
  c.fillText(s, 0, 0, max)
  c.restore()
}
function umbrella(c: Pen, t: number) {
  const rise = ease((t - 21) / 23),
    open = ease((t - 40) / 16)
  if (!rise) return
  c.save()
  c.translate(-90, -2)
  c.rotate(-0.07)
  block(c, -3, -146 * rise, 7, 146 * rise, ink)
  block(c, -1, -146 * rise, 3, 146 * rise, '#ffe6b7')
  c.translate(0, -153 * rise)
  c.scale(0.08 + open * 0.92, rise)
  block(c, -4, -10, 8, 12, ink)
  for (let i = 0; i < 5; i++) {
    const x = -76 + i * 30
    const dy = 36 + 9 * (1 - open)
    shape(c, [0, 0, x, dy, x + 4, dy + 9, x + 24, dy + 9, x + 31, dy], ink)
    shape(c, [0, 3, x + 3, dy, x + 6, dy + 6, x + 22, dy + 6, x + 28, dy], i % 2 ? cream : '#ff4256')
    shape(c, [x + 3, dy, x + 6, dy + 6, x + 22, dy + 6, x + 28, dy], i % 2 ? '#e7bd9b' : '#aa1743')
  }
  c.restore()
}
function laptop(c: Pen, t: number, art: Art) {
  c.save()
  const scale = 1 - ease((t - 52) / 24)
  c.translate(-58 * (1 - scale), 0)
  c.scale(scale, scale)
  const open = ease(t / 13)
  c.save()
  c.scale(1, open)
  block(c, -74, -107, 148, 100, ink)
  block(c, -70, -103, 140, 92, '#977bdd')
  block(c, -68, -101, 136, 88, '#2d2850')
  if (t < 48) {
    c.save()
    c.beginPath()
    c.rect(-63, -98, 126, 69)
    c.clip()
    c.drawImage(art.ajPortrait, -63, -103, 126, 126)
    c.restore()
    block(c, -61, -94, 32, 12, ink)
    label(c, '● AJ', -46, -88, 9, '#94ff8d')
    for (let i = -1; i <= 1; i++) block(c, i * 23 - 7, -26, 14, 9, i ? '#c2bee6' : '#ff5164')
  } else label(c, 'SIN SEÑAL', 0, -56, 13, cream)
  c.restore()
  shape(c, [-74, -13, 74, -13, 86, -7, 84, 0, -84, 0, -87, -7], ink)
  block(c, -80, -8, 160, 4, '#98a8dc')
  block(c, -16, -8, 32, 3, '#454565')
  c.restore()
}
function suitcase(c: Pen, t: number, x: number, art: Art) {
  const reveal = ease((t - 32) / 13) * (1 - ease((t - 64) / 12))
  c.save()
  c.translate(x, -3)
  for (let j = 0; j < 2; j++) block(c, -21 + 36 * j, -6, 9, 10, ink)
  block(c, -26, -55, 54, 51, ink)
  block(c, -23, -52, 48, 44, '#efa018')
  block(c, -18, -49, 5, 39, '#ffe971')
  block(c, 15, -49, 5, 39, '#ae4212')
  block(c, -9, -41, 19, 14, cream)
  block(c, -3, -38, 7, 8, '#ed2753')
  c.save()
  c.translate(-26, -55)
  c.rotate(-1.5 * reveal)
  block(c, 0, -10, 54, 12, ink)
  block(c, 2, -7, 50, 5, '#b38aff')
  c.restore()
  if (reveal) {
    c.save()
    c.beginPath()
    c.rect(-47, -172, 94, 119)
    c.clip()
    c.drawImage(art.broker, -39, -53 - 79 * reveal, 80, 80)
    c.restore()
    stamp(c, 'heart', -30, -81 - 55 * reveal, 1.5)
    stamp(c, 'flower', 38, -84 - 33 * reveal, 1.8)
  }
  c.restore()
}
export function entrance(c: Pen, art: Art, m: Match, p: Fighter, t: number) {
  const id = p.profile.rig
  const image = art[palette(m.fighters, p.id)]
  const exit = 1 - ease((t - 71) / 18)
  const walk: Pose = Math.floor(t / 6) % 2 ? 'idle' : 'walk'
  const run = -210 * (1 - ease((t + 6) / 43))
  c.save()
  c.translate(p.x, p.y)
  c.scale(p.face, 1)
  const actor = (key: Pose, x = 0, y = 0, size = 170) => {
    drawCel(c, image, poses[key], Math.round(x) - size / 2, Math.round(y) - size, size)
  }
  const shade = (x: number, w = 54) => {
    c.fillStyle = '#160f2799'
    c.beginPath()
    c.ellipse(x, 0, w, 7, 0, 0, Math.PI * 2)
    c.fill()
  }
  const dust = (start: number) => {
    const u = (t - start) / 20
    if (u < 0 || u > 1) return
    c.save()
    c.globalAlpha = 1 - u
    for (let j = 0; j < 14; j++) {
      const x = (j % 2 ? -1 : 1) * (18 + u * (33 + j * 3))
      block(c, x, -4 - ((j % 5) + 1) * Math.sin(u * Math.PI) * 4, 8 + (j % 5), 4, cream)
    }
    c.restore()
  }
  if (id === 'fede') {
    shade(run)
    actor(t < 37 ? 'ram' : t < 63 ? 'argentina' : t < 79 ? 'kiss' : 'idle', run)
    dust(35)
    if (t >= 63 && t < 82) stamp(c, 'heart', 34 + (t - 63) * 2, -110 - (t - 63), 1.6)
  } else if (id === 'paco') {
    const x = -228 + 257 * ease(t / 43) - 29 * ease((t - 43) / 17)
    shade(x)
    actor(
      t < 44 ? 'ram' : t < 51 ? 'hurt' : t < 60 ? 'low' : t < 78 ? 'victory' : 'idle',
      x,
      t < 44 ? -2 * Math.abs(Math.sin(t * 0.52)) : 0,
    )
    dust(41)
  } else if (id === 'emilio') {
    shade(run, 64)
    if (t < 56) {
      c.save()
      c.translate(run, 0)
      cab(c, t, false)
      c.save()
      c.beginPath()
      c.rect(-40, -132, 75, 85)
      c.clip()
      actor('levers', -18)
      c.restore()
      cab(c, t, true)
      arm(c, 28, -47, 59, -148, 93, -78 + 26 * Math.sin(t * 0.13), -0.5)
      c.restore()
    } else actor(t < 78 ? 'peace' : 'idle')
    dust(36)
    dust(55)
  } else if (id === 'juan') {
    const x = -180 * (1 - ease(t / 61))
    shade(x, 40)
    actor(t < 44 ? walk : t < 63 ? 'victory' : 'idle', x)
  } else if (id === 'aj') {
    shade(0)
    if (exit) laptop(c, t, art)
    if (t > 27) {
      const u = ease((t - 27) / 33),
        dy = -69 * (1 - u) - 67 * Math.sin(u * Math.PI)
      actor(
        t < 59 ? 'jump' : t < 66 ? 'low' : t < 76 ? 'guard' : 'idle',
        32 * Math.sin(u * Math.PI),
        dy,
        50 + 120 * u,
      )
      dust(59)
    }
  } else if (id === 'coca') {
    c.save()
    c.globalAlpha = exit
    umbrella(c, t)
    c.restore()
    shade(run)
    if (t < 43) actor('cooler', run, -3 * Math.abs(Math.sin(t * 0.43)))
    else {
      c.save()
      c.globalAlpha = exit
      const x = 58 + 18 * ease((t - 43) / 13),
        y = -41 - 52 * (1 - ease((t - 43) / 12))
      block(c, x - 27, y, 54, 40, ink)
      block(c, x - 24, y + 3, 48, 34, '#238ac4')
      block(c, x - 24, y + 3, 48, 10, cream)
      block(c, x - 9, y + 8, 18, 14, ink)
      block(c, x - 6, y + 9, 12, 10, '#ffc237')
      c.restore()
      actor(t < 51 ? 'low' : t < 74 ? 'chair' : t < 80 ? 'low' : 'idle')
      dust(55)
    }
  } else if (id === 'seba') {
    const air = 1 - ease((t + 2) / 36)
    shade(run, 54 - 20 * air)
    const dy = -166 * air
    if (t < 37) {
      c.save()
      c.translate(run - 42, dy - 35)
      for (let j = 0; j < 5; j++) block(c, -83 - j * 8, -37 + j * 11, 48, 3, j % 2 ? '#ff8fd1' : cream)
      c.restore()
    }
    if (t < 35) actor('suitcase', run, dy)
    else {
      c.save()
      c.globalAlpha = exit
      suitcase(c, t, 68, art)
      c.restore()
      actor(t < 42 ? 'low' : t < 69 ? 'portfolio' : t < 78 ? 'guard' : 'idle')
    }
    dust(36)
  } else if (id === 'pilar') {
    shade(run)
    actor(t < 34 ? walk : t < 54 ? 'marking' : t < 72 ? 'order' : t < 79 ? 'tablet' : 'idle', run)
    if (t > 22 && exit) {
      c.save()
      c.translate(-83, -116)
      c.rotate(-0.1)
      const s = ease((t - 22) / 11) * exit
      c.scale(s, s)
      block(c, -47, -54, 94, 108, ink)
      block(c, -43, -50, 86, 100, cream)
      block(c, -17, -57, 34, 11, ink)
      block(c, -14, -55, 28, 6, '#93b7d6')
      label(c, 'LISTA', 0, -32, 13, ink)
      for (let i = 0; i < 3; i++) {
        block(c, -31, -17 + 17 * i, 46 - i * 4, 3, '#737399')
        if (t > 31 + 6 * i) label(c, '✓', 24, -16 + i * 17, 15, '#24894d')
      }
      if (t > 49) {
        block(c, -48, 19, 96, 23, '#cb133c')
        label(c, '¡FALTA!', 0, 31, 16, cream)
      }
      c.restore()
    }
  } else if (id === 'lazaro') {
    const u = ease(t / 55)
    const x = -123 * (1 - ease(t / 43)),
      y = -183 * (1 - u)
    shade(x, 31 + 23 * u)
    actor(t < 54 ? 'upper' : t < 62 ? 'low' : t < 79 ? 'selfie' : 'idle', x, y)
    if (t < 75) {
      c.save()
      c.translate(
        x + 33 + 65 * ease((t - 52) / 23),
        y - 177 - 137 * ease((t - 50) / 20) + Math.sin(t * 0.46) * 2,
      )
      drone(c, t, 2.1)
      c.restore()
    }
    dust(53)
  } else {
    shade(run)
    actor(t < 36 ? walk : t < 55 ? 'cheer' : t < 66 ? 'aim' : t < 78 ? 'finger' : 'idle', run)
    if (t >= 66 && t < 78) stamp(c, 'spark', 92, -110, 2.4 - (t - 66) / 6)
    dust(36)
  }
  c.restore()
  if (t < 84) {
    c.save()
    c.globalAlpha = ease(t / 8) * (1 - ease((t - 68) / 16))
    const x = p.x
    block(c, x - 108, 319, 216, 25, ink)
    block(c, x - 108, 319, 216, 2, p.style.color)
    label(c, lines[id], x, 333, 12, cream, 203)
    c.restore()
  }
}
