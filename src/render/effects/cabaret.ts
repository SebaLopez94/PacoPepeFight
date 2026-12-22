import { drone } from './drone.ts'
import { stamp } from './stickers.ts'
import type { Attack } from '../../core/content.ts'

type Pen = CanvasRenderingContext2D
const pink = '#ff3450',
  blue = '#55dbff'
const unit = (v: number) => Math.min(1, Math.max(0, v))

// The support foot in the atlas is registered at (96,224).
export function dancer(
  c: Pen,
  sheet: HTMLImageElement,
  row: number,
  x: number,
  y: number,
  size: number,
  dir: number,
  frame: number,
) {
  const pose = frame < -6 || frame >= 11 ? 0 : frame < 0 || frame >= 6 ? 1 : 2
  c.save()
  c.translate(x, y)
  c.scale((dir * size) / 224, size / 224)
  c.fillStyle = '#10052599'
  c.beginPath()
  c.ellipse(0, 0, 44, 5, 0, 0, Math.PI * 2)
  c.fill()
  if (pose === 2) {
    c.save()
    c.globalAlpha *= 1 - frame / 7
    c.strokeStyle = row ? blue : pink
    c.lineWidth = 6
    c.beginPath()
    c.arc(6, -85, 100, -0.75, 0.6)
    c.stroke()
    stamp(c, 'spark', 98, -145, 1.6)
    c.restore()
  }
  c.drawImage(sheet, pose * 224, row * 224, 224, 224, -96, -224, 224, 224)
  c.restore()
}

// Each accent starts on the same simulation frame as its hit test.
export function showBeat(
  c: Pen,
  sheet: HTMLImageElement,
  frame: number,
  beat: number,
  distance: number,
) {
  const part = Math.floor(frame / beat)
  const t = frame % beat
  const x = Math.max(70, Math.min(165, distance))
  if (part < 2) {
    const dir = part ? -1 : 1
    c.save()
    c.translate(x + dir * (t - 2) * 5, -87 + dir * (t - 2) * 5)
    c.rotate(dir * 0.44)
    c.scale(dir, 1)
    c.fillStyle = part ? pink : blue
    for (let i = 0; i < 3; i++) c.fillRect(-60 + i * 6, i * 5 - 8, 41, 2)
    drone(c, frame, 1.28)
    c.restore()
  }
  for (let row = 0; row < 2; row++) {
    const start = (2 + row) * beat
    const age = frame - start
    const alpha = unit((age + 8) / 6) * unit((5 * beat - frame) / 5)
    if (!alpha) continue
    const dir = row ? -1 : 1
    c.save()
    c.globalAlpha *= alpha
    const base = x - dir * (62 + 20 * (1 - alpha))
    c.fillStyle = row ? '#53cfff42' : '#ff62c646'
    c.beginPath()
    c.moveTo(base - 38, 0)
    c.lineTo(base + 22 * dir, -204)
    c.lineTo(base + 38, 0)
    c.fill()
    dancer(c, sheet, row, base, -2, 148, dir, frame >= 4 * beat - 4 ? frame - 4 * beat : age)
    c.restore()
  }
}

export function travelStrike(c: Pen, key: Attack, frame: number, duration: number) {
  const u = frame / duration
  if (key === 'ram') {
    // Laptop charge sheds a trail of keys and loose boarding passes.
    for (let j = 0; j < 5; j++) {
      const t = (frame * 0.074 + j / 5) % 1
      c.save()
      c.globalAlpha *= 1 - t
      c.translate(-30 - 92 * t, -80 + 21 * Math.sin(j * 7 + t * 5))
      c.rotate(t * 4 + j)
      c.fillStyle = '#fff5ce'
      c.fillRect(-10, -5, 20, 10)
      c.fillStyle = j % 2 ? pink : '#006e99'
      c.fillRect(-10, -5, 20, 3)
      c.fillRect(-7, 0, 7, 2)
      c.fillRect(4, -1, 3, 5)
      c.restore()
    }
    stamp(c, 'spark', 76, -97, 1 + 0.35 * Math.sin(frame))
  } else if (key === 'upper' || key === 'heavy') {
    const upper = key === 'upper'
    c.save()
    c.globalAlpha *= 1 - u
    c.translate(upper ? 10 : 24, upper ? -88 : -78)
    c.scale(upper ? 0.66 : 1, upper ? 1.25 : 0.92)
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.strokeStyle = i === 1 ? '#fff5bf' : upper ? blue : pink
      c.lineWidth = 4 - i
      c.arc(0, 0, 68 + i * 5, 0.6 - u, (upper ? -1.11 : -0.69) - 0.4 * u, true)
      c.stroke()
    }
    c.restore()
    if (upper) stamp(c, 'plane', 50 - 14 * u, -142 - 40 * u, 1.65 - u)
  }
}
