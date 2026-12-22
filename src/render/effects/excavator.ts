import { clamp } from '../../core/content.ts'
import type { Attack } from '../../core/content.ts'

type Pen = CanvasRenderingContext2D
const ink = '#150f27',
  steel = '#566079',
  gold = '#ffae09',
  amber = '#ba4a0f',
  light = '#ffea82'
const unit = (t: number) => clamp(t, 0, 1)
function box(c: Pen, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}
function plate(c: Pen, color: string, ...points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 2.5
  c.lineJoin = 'round'
  c.stroke()
}
function pivot(c: Pen, x: number, y: number, r: number) {
  for (const [i, color] of [ink, steel, ink, light].entries()) {
    c.beginPath()
    c.arc(x, y, r * (1 - i * 0.27), 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
}
function piston(c: Pen, x: number, y: number, endX: number, endY: number, w: number) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(endY - y, endX - x))
  const length = Math.hypot(endX - x, endY - y)
  box(c, 0, -w - 6, length, 6, ink)
  box(c, 1, -w - 5, length - 2, 2, '#d7f6f9')
  box(c, 1, -w - 8, length * 0.54, 9, ink)
  box(c, 2, -w - 7, length * 0.54 - 2, 5, steel)
  plate(c, amber, 0, -w, length, -w * 0.58, length, w * 0.58, 0, w)
  box(c, 0, -w * 0.48, length, w * 0.73, gold)
  box(c, 1, -w * 0.45, length - 2, 2, light)
  c.restore()
}
export function arm(
  c: Pen,
  baseX: number,
  baseY: number,
  jointX: number,
  jointY: number,
  x: number,
  y: number,
  curl: number,
) {
  piston(c, baseX, baseY, jointX, jointY, 10)
  piston(c, jointX, jointY, x, y, 8)
  pivot(c, baseX, baseY, 9)
  pivot(c, jointX, jointY, 8)
  c.save()
  c.translate(x, y)
  c.rotate(curl)
  plate(c, steel, -8, -4, 4, -8, 17, 0, 23, 19, 17, 30, -21, 34, -13, 27, 0, 21)
  plate(c, gold, -7, 0, 6, -5, 15, 4, 19, 21, 11, 26, -11, 28, -1, 19)
  box(c, 7, 5, 4, 15, amber)
  box(c, 11, 9, 3, 10, light)
  for (let i = 0; i < 3; i++)
    plate(c, '#abbacb', -18 + i * 11, 28, -10 + i * 11, 27, -16 + i * 11, 36, -22 + i * 11, 36)
  pivot(c, 0, 0, 6)
  c.restore()
}
// The pilot is rendered between the cab glass and the tracks.
export function cab(c: Pen, t: number, front: boolean) {
  if (!front) {
    plate(c, '#203753', -43, -28, -43, -127, -32, -137, 24, -137, 39, -91, 39, -25)
    plate(c, '#347592', -37, -34, -37, -123, -30, -131, 19, -131, 32, -91, 32, -34)
    box(c, -51, -102, 8, 45, ink)
    box(c, -49, -101, 3, 38, steel)
    box(c, -30, -145, 12, 8, ink)
    box(c, -28, -144, 8, 6, Math.floor(t / 5) % 2 ? '#ff6023' : light)
    return
  }
  plate(c, gold, -73, -28, -73, -70, -63, -80, -39, -80, -39, -52, 39, -52, 44, -30)
  box(c, -70, -40, 110, 9, amber)
  box(c, -68, -72, 23, 4, light)
  for (let i = 0; i < 4; i++) box(c, -66 + i * 5, -64, 3, 16, ink)
  box(c, -38, -135, 60, 4, gold)
  for (let i = 0; i < 6; i++)
    plate(c, ink, -32 + i * 12, -49, -28 + i * 12, -49, -33 + i * 12, -42, -37 + i * 12, -42)
  plate(c, steel, -59, -2, -69, -10, -69, -21, -58, -31, 39, -31, 50, -22, 50, -10, 39, -2)
  for (let i = 0; i < 5; i++) pivot(c, -55 + i * 23, -16, 11)
  for (let i = 0; i < 10; i++) box(c, -56 + i * 10 - ((t * 2) % 10), -5, 7, 4, ink)
  box(c, 30, -49, 7, 6, '#fffada')
}
export function machinery(c: Pen, key: Attack, frame: number, active: number, reach: number) {
  const upper = key === 'upper'
  const f = unit((frame + 6) / 6)
  const lift = upper ? unit((frame + 4) / 9) : key === 'grab' ? unit((frame + 2) / 6) : 0.12
  const x = reach - 20 - (1 - f) * 32
  const y = -62 - lift * (upper ? 98 : 62)
  c.save()
  if (!upper) cab(c, frame + 6, true)
  c.globalAlpha *= Math.min(f, unit((active + 7 - frame) / 7))
  arm(c, upper ? 23 : 28, upper ? -78 : -47, upper ? 38 : 45, y - 44, x, y, -0.28 - lift * 0.91)
  c.restore()
}
export function rings(c: Pen, t: number) {
  for (let j = 2; j >= 0; j--) {
    const r = 15 - j * 3 + Math.sin(t * 0.38 + j) * 1.5
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * Math.PI * 2
      const x = -j * 12 + Math.cos(a) * r * 0.58
      const y = Math.sin(a) * r + 2 * Math.cos(t * 0.25 + j)
      box(c, x - 4, y - 4, 9, 9, '#29244283')
      box(c, x - 3, y - 3, 7, 7, j ? '#dce4ef7f' : '#e5f7ff')
      box(c, x - 2, y - 3, 4, 2, '#ffffffaa')
    }
  }
}
export function rave(c: Pen, t: number, wide: boolean) {
  const beat = 1 - (Math.max(0, t) % 15) / 15
  const width = wide ? 640 : 212
  const count = wide ? 64 : 26
  const start = wide ? 0 : -56
  c.save()
  for (let i = 0; i < count; i++) {
    const h = (wide ? 160 : 60) * (0.35 + beat * 0.65) * (0.6 + 0.4 * Math.sin(i * 1.41 + t * 0.51))
    const x = start + (i * width) / count
    for (let j = 0; j < h; j += 7)
      box(c, x, -6 - j, width / count - 2, 5, j > h * 0.7 ? '#ff8b38' : '#51ecf6bd')
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      c.beginPath()
      c.moveTo(start + (s === 1 ? 0 : width), -4)
      c.lineTo(
        start + width * (0.5 + s * (0.48 - i * 0.26 + 0.23 * Math.cos(t * 0.14 + i))),
        wide ? -310 : -165,
      )
      c.strokeStyle = i % 2 ? '#fe4ce3a0' : '#36fbfbc0'
      c.lineWidth = wide ? 3 : 1.5
      c.stroke()
    }
  }
  c.restore()
}
export function bassWave(c: Pen, t: number, reach: number) {
  const phase = (t % 15) / 15
  for (let i = 0; i < 3; i++) {
    const p = (phase + i / 3) % 1
    c.beginPath()
    c.ellipse(37 + (reach - 37) * p, -82, 8 + 14 * p, 18 + 47 * p, 0, -1.7, 1.7)
    c.strokeStyle = i % 2 ? '#ffdf45' : '#76feff'
    c.lineWidth = 5 - 3 * p
    c.stroke()
  }
}
