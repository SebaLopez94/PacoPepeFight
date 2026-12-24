import { drawObjects } from '../ultimates/choreography.ts'
import { paintCue } from '../ultimates/effects.ts'
import { clashTarget, clashClose, gripFrames } from '../combat/defense.ts'
import type { Match } from '../combat/combat.ts'
import type { Art } from './canvas-painter.ts'
import { clamp } from '../core/content.ts'

type Pen = CanvasRenderingContext2D
const colors = ['#ff6640', '#55dfff']
const ink = '#100a23'

function caption(c: Pen, text: string, x: number, y: number, size: number, fill: string, max: number) {
  c.fillStyle = fill
  c.textAlign = 'center'
  c.font = 'italic 1000 ' + size + 'px Arial, sans-serif'
  c.lineWidth = 3
  c.strokeStyle = ink
  c.strokeText(text, x, y, max)
  c.fillText(text, x, y, max)
}

export function drawExchange(
  c: Pen,
  m: Match,
  art: Art,
  keys: string[],
  width: number,
  fraction: number,
  reduced: boolean,
) {
  const grip = m.grip
  if (grip?.escapable && grip.age < gripFrames) {
    const x = clamp((m.players[0].x + m.players[1].x) / 2, 78, 562)
    c.save()
    c.fillStyle = ink
    c.fillRect(x - 68, 109, 136, 25)
    caption(c, '¡SUÉLTATE!  ·  AGARRE', x, 125, 12, '#fff6d5', 128)
    c.fillStyle = colors[1 - grip.owner]
    c.fillRect(x - 66, 130, 132 * (1 - (grip.age + fraction) / gripFrames), 3)
    c.restore()
  }
  const d = m.clash
  if (!d) return
  const time = d.age + fraction
  const result = d.age >= clashClose
  const cue = time >= clashTarget && !result
  const entry = reduced ? 1 : 1 - Math.pow(1 - clamp(time / 11, 0, 1), 3)
  c.save()
  c.translate(320, 180)
  c.fillStyle = '#090620e8'
  c.fillRect(-width / 2, -180, width, 360)
  for (const p of m.players) {
    const i = p.id,
      dir = i ? -1 : 1
    c.save()
    c.scale(dir, 1)
    c.translate(-95 * (1 - entry) + (result && !reduced ? (d.winner === i ? 15 : -18) : 0), 0)
    c.beginPath()
    c.moveTo(-width / 2, -106)
    c.lineTo(22 * dir - 4, -106)
    c.lineTo(-22 * dir - 4, 66)
    c.lineTo(-width / 2, 66)
    c.closePath()
    c.clip()
    const color = colors[i]
    const grad = c.createLinearGradient(-275, 0, 0, 0)
    grad.addColorStop(0, ink)
    grad.addColorStop(1, color)
    c.fillStyle = grad
    c.fillRect(-width / 2, -106, width / 2 + 40, 172)
    c.fillStyle = '#fff5'
    for (let n = 0; n < 19; n++) {
      const x = -width / 2 + ((n * 41 + (reduced ? 0 : time * 5)) % (width / 2))
      c.fillRect(x, n * 9 - 101, 20 + n * 3, (n % 3) + 1)
    }
    const objects = p.profile.ultimate.choreography?.clash
    const space = objects && { x: -28, y: 0, face: 1, casterX: -139, casterY: 0, rivalX: 139, rivalY: 0 }
    if (space) drawObjects(c, art, objects, time, space, 'back', reduced)
    if (!reduced) {
      c.save()
      c.globalAlpha *= 0.5
      paintCue(c, art, m, p, 'clash', -28, 0, time, false, 1)
      c.restore()
    }
    if (result && d.winner !== i) c.globalAlpha = 0.44
    c.imageSmoothingEnabled = false
    c.save()
    c.translate(-139, 0)
    if (!p.profile.sprites && p.profile.rig === 'emilio') c.scale(-1, 1)
    c.drawImage(art[p.profile.portrait], -121, -122, 242, 242)
    c.restore()
    if (space) drawObjects(c, art, objects, time, space, 'front', reduced)
    c.restore()
    const x = -dir * 164
    caption(c, p.profile.name.toUpperCase(), x, -116, 16, color, 242)
    const tap = d.taps[i]
    const hint =
      tap >= 0
        ? tap < clashTarget - 3
          ? 'PRONTO'
          : tap > clashTarget + 3
            ? 'TARDE'
            : '¡CLAVADO!'
        : result
          ? 'SIN PULSAR'
          : m.mode === 'cpu' && i
            ? 'CPU'
            : keys[i]
              ? 'PULSA  ' + keys[i]
              : 'RIVAL'
    caption(c, hint, x, 139, 17, tap < 0 ? color : '#fff4bb', 195)
  }
  caption(c, 'CHOQUE DE DEFINITIVAS', 0, -145, 24, '#ffde5c', 448)
  caption(
    c,
    result ? (d.winner < 0 ? 'EMPATE' : '¡GANA J' + (d.winner + 1) + '!') : cue ? '¡YA!' : 'VS',
    0,
    -7,
    31,
    '#fff2a1',
    155,
  )
  c.fillStyle = '#483959'
  c.fillRect(-232, 84, 464, 11)
  c.fillStyle = '#ffe95e'
  c.fillRect(-16, 81, 32, 17)
  for (let i = 0; i < 2; i++) {
    const t = d.taps[i] < 0 ? Math.min(time, clashClose) : d.taps[i]
    const x = (i ? 1 : -1) * 220 * (1 - t / clashTarget)
    c.fillStyle = colors[i]
    c.fillRect(x - 4, 78 + i * 10, 8, 13)
  }
  caption(c, result ? '' : 'UNA PULSACIÓN EN EL CENTRO', 0, 116, 11, '#ffffff', 210)
  c.restore()
}
