import { stamp } from './stickers.ts'
import { sideB } from '../../fighters/seba.ts'

type Pen = CanvasRenderingContext2D
const ink = '#100d22'
const tau = Math.PI * 2
const gold = '#ffcb59'

// Spin the grooves and the off-centre label mark, not the fighter's arm.
export function vinyl(c: Pen, time: number, limited = false) {
  c.save()
  c.rotate(time * 0.31)
  c.lineWidth = 1
  c.beginPath()
  c.arc(0, 0, 15, 0, tau)
  c.fillStyle = limited ? '#a43315' : ink
  c.fill()
  c.strokeStyle = limited ? '#ffe9a3' : '#ede7ff'
  c.stroke()
  for (let i = 0; i < 4; i++) {
    const r = 7 + i * 2
    c.strokeStyle = limited ? '#ec7734' : '#3e3952'
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.stroke()
    c.strokeStyle = limited ? '#ffcd68' : '#9d99b3'
    c.beginPath()
    c.arc(0, 0, r, 0.12, 0.43)
    c.moveTo(-r, 0)
    c.arc(0, 0, r, Math.PI, Math.PI + 0.24)
    c.stroke()
  }
  c.fillStyle = limited ? '#ffe397' : '#ff6235'
  c.beginPath()
  c.arc(0, 0, 5.6, 0, tau)
  c.fill()
  c.fillStyle = ink
  c.fillRect(-1, -1, 2, 2)
  c.fillRect(-2, -4, 4, 1)
  c.fillStyle = '#ffefd5'
  c.fillRect(-2, 2, 3, 1)
  c.restore()
}

export function recordShot(c: Pen, age: number, limited: boolean) {
  const fast = limited && age > sideB.leadIn
  const trail = fast ? 38 : limited ? 13 : 24
  c.fillStyle = limited ? gold : '#77ffe2'
  for (let i = 0; i < 3; i++) {
    const w = trail * (0.48 + 0.38 * Math.cos(age * 0.46 + i)) + 3
    c.fillRect(-13 - w, i * 7 - 8, w, 2)
  }
  if (!limited && age > 4) stamp(c, 'note', -25, -14 + Math.sin(age * 0.44) * 4, 1.05)
  if (fast) {
    c.globalAlpha = 0.32
    c.save()
    c.translate(-14, 0)
    vinyl(c, age - 2, true)
    c.restore()
    c.globalAlpha = 1
    stamp(c, 'note', -27, -17 + Math.sin(age * 0.44) * 4, 1.15)
  }
  vinyl(c, age, limited)
}

export function soundWave(c: Pen, frame: number, beat: number, reach: number) {
  const u = (frame % beat) / beat
  const bass = 1 - u
  for (let i = 0; i < 18; i++) {
    const x = 58 + ((reach - 62) * i) / 17
    const h = 3 + Math.abs(Math.sin(0.63 * i - frame * 0.33)) * (10 + bass * 18)
    c.fillStyle = ink
    c.fillRect(x - 1, -97 - h, 6, 2 * h + 2)
    c.fillStyle = i % 4 < 2 ? '#79ffde' : '#ff82b4'
    c.fillRect(x, -96 - h, 4, h * 2)
    c.fillStyle = '#ffebae'
    c.fillRect(x, -98 - h, 4, 3)
  }
  for (let j = 0; j < 3; j++) {
    const t = (u + j / 3) % 1
    stamp(c, 'note', 60 + (reach - 60) * t, -125 - 17 * Math.sin(t * Math.PI), 1.2 + 0.4 * bass)
  }
}

export function steam(c: Pen, age: number, x: number, y: number) {
  c.fillStyle = '#fff9e3ce'
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 6; j++) {
      const n = (j * 3 + age * 1.1 + i * 7) % 21
      c.fillRect(Math.round(x + i * 5 + Math.sin(n * 0.28 + age / 5) * 2), Math.round(y - n), 2, 2)
    }
  }
}

export function espresso(c: Pen, frame: number, x: number, y: number, upper: boolean) {
  for (let i = 0; i < 10; i++) {
    const t = (frame + i * 1.43) % 10
    const a = i * 2.4
    const dx = Math.round(x + (upper ? 10 : 4) * Math.cos(a) + t * (upper ? 1 : 2.4))
    const dy = Math.round(y + Math.sin(a) * (6 + t) - t * (upper ? 3.6 : 1.6) + t * t * 0.12)
    c.fillStyle = '#481c18'
    c.fillRect(dx - 1, dy - 1, 6, 5)
    c.fillStyle = i % 2 ? '#dc7a33' : '#ffdfa1'
    c.fillRect(dx, dy, 4, 3)
  }
}
