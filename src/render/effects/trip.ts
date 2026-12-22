import { clamp } from '../../core/content.ts'
import { stamp } from './stickers.ts'
import type { Match } from '../../combat/combat.ts'
type Pen = CanvasRenderingContext2D
const TAU = Math.PI * 2
const ink = '#170d3e'
const neon = ['#341054', '#6118ab', '#d52aac', '#ff7152', '#ffde4f', '#55fabb', '#1575cd', '#26286f']

// Quarter-resolution polar map, sampled with a drifting palette. Keep the HUD and fighters untouched.
let tunnel: HTMLCanvasElement | undefined
let pixels: ImageData
let output: Uint32Array
let lastShift = -1
const polar = new Uint16Array(320 * 180)
const colors = new Uint32Array(512)
function prepare() {
  tunnel = document.createElement('canvas')
  tunnel.width = 320
  tunnel.height = 180
  pixels = tunnel.getContext('2d')!.createImageData(320, 180)
  output = new Uint32Array(pixels.data.buffer)
  for (let i = 0; i < polar.length; i++) {
    const x = (i % 320) - 160,
      y = Math.floor(i / 320) - 83
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x)
    polar[i] =
      Math.round(
        512 *
          ((3 * a) / TAU -
            Math.log(12 + r) * 1.17 +
            0.085 * Math.sin(9 * a + r * 0.063) +
            0.045 * Math.cos(r * 0.18 - 6 * a)),
      ) & 511
  }
  for (let i = 0; i < 512; i++) {
    const k = i >> 6,
      f = (i % 64) / 64
    const mix = (channel: number) =>
      Math.round(
        parseInt(neon[k].slice(channel, channel + 2), 16) * (1 - f) +
          parseInt(neon[(k + 1) % 8].slice(channel, channel + 2), 16) * f,
      )
    colors[i] = (255 << 24) | (mix(5) << 16) | (mix(3) << 8) | mix(1)
  }
}
export function kaleidoscope(c: Pen, t: number, motion: boolean) {
  if (!tunnel) prepare()
  const shift = Math.floor(t * (motion ? 3.5 : 0.65)) & 511
  if (lastShift !== shift) {
    for (let i = 0; i < output.length; i++) output[i] = colors[(polar[i] + shift) & 511]
    tunnel!.getContext('2d')!.putImageData(pixels, 0, 0)
    lastShift = shift
  }
  c.save()
  c.imageSmoothingEnabled = false
  const width = c.canvas.width / 2
  const left = 320 - width / 2
  for (let x = -640; x < 640 - left; x += 640) {
    if (x + 640 <= left) continue
    c.save()
    if (x) {
      c.translate(x + 640, 0)
      c.scale(-1, 1)
    }
    c.drawImage(tunnel!, 0, 0, 640, 360)
    c.restore()
  }
  c.fillStyle = '#16053562'
  c.fillRect(left, 0, width, 360)
  c.translate(320, 166)
  for (let i = 0; i < 17; i++) {
    const a = (i * TAU) / 17 + t * (motion ? 0.012 : 0.002)
    const r = 133 + 46 * Math.sin(i * 3 + t * 0.043)
    const x = 1.65 * r * Math.cos(a),
      y = r * Math.sin(a)
    c.save()
    c.translate(x, y)
    c.rotate(a + 1.57)
    stamp(c, 'leaf', 0, 0, 1.3 + (i % 3) * 0.65)
    c.restore()
  }
  c.restore()
}
function oval(c: Pen, x: number, y: number, w: number, h: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, TAU)
  c.fill()
}
// A seven-pointed, serrated leaf with a face and independent swaying leaflets.
export function bigLeaf(c: Pen, t: number, ko: boolean) {
  c.save()
  c.translate(312, 192 + 5 * Math.sin(t * 0.12))
  const grow = 0.52 + 0.48 * (1 - (1 - clamp(t / 15, 0, 1)) ** 3)
  c.scale(grow, grow)
  c.rotate(0.06 * Math.sin(t * 0.1))
  c.lineJoin = 'round'
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = [ink, '#38bc4c', '#b3ff4a'][i]
    c.lineWidth = [16, 10, 3][i]
    c.beginPath()
    c.moveTo(0, 8)
    c.quadraticCurveTo(-3, 48, 18, 75)
    c.stroke()
  }
  for (const i of [-3, 3, -2, 2, -1, 1, 0]) {
    c.save()
    c.rotate(i * (0.596 + Math.sin(t * 0.09) * 0.023))
    const length = 146 - 7 * i * i
    const leaf = new Path2D()
    leaf.moveTo(0, 0)
    for (const side of [-1, 1]) {
      for (let j = 1; j <= 9; j++) {
        const u = (side < 0 ? j : 10 - j) / 10
        const width = (19 - Math.abs(i)) * Math.sin(u * Math.PI) ** 0.8
        leaf.lineTo(side * width, -u * length - 6)
        leaf.lineTo(side * (width - 5), -u * length)
      }
      leaf.lineTo(0, side < 0 ? -length : 0)
    }
    leaf.closePath()
    c.lineWidth = 7
    c.strokeStyle = ink
    c.stroke(leaf)
    c.fillStyle = i % 2 ? '#24db6b' : '#9efe39'
    c.fill(leaf)
    c.clip(leaf)
    c.fillStyle = i % 2 ? '#089569' : '#46cd36'
    c.fillRect(-24, -155, 24, 160)
    c.beginPath()
    c.moveTo(0, 1)
    c.lineTo(0, -length * 0.91)
    for (let j = 2; j < 8; j++) {
      c.moveTo(0, -length * j * 0.1)
      c.lineTo(-14, -length * j * 0.1 - 14)
      c.moveTo(0, -length * j * 0.1)
      c.lineTo(14, -length * j * 0.1 - 14)
    }
    c.strokeStyle = '#14553c'
    c.lineWidth = 1.8
    c.stroke()
    c.restore()
  }
  oval(c, 0, -13, 36, 32, ink)
  oval(c, 0, -15, 33, 30, '#99f339')
  for (const d of [-1, 1]) {
    oval(c, d * 15, -22, 14, 14, ink)
    oval(c, d * 15, -22, 11, 11, '#ffb8e4')
    c.save()
    c.translate(d * 15, -22)
    c.rotate(-t * 0.14)
    c.beginPath()
    for (let j = 0; j < 52; j++) {
      const a = j * 0.26
      c.lineTo(0.18 * j * Math.cos(a), 0.18 * j * Math.sin(a))
    }
    c.lineWidth = 2.3
    c.strokeStyle = '#642379'
    c.stroke()
    c.restore()
  }
  c.beginPath()
  c.moveTo(-14, -3)
  c.quadraticCurveTo(0, ko ? 14 : 7, 14, -4)
  c.strokeStyle = ink
  c.lineWidth = 4
  c.stroke()
  c.restore()
}
export function smokeWave(c: Pen, t: number, reach: number) {
  c.save()
  for (let j = 0; j < 5; j++) {
    c.beginPath()
    for (let x = 22; x <= reach; x += 3) {
      const u = (x - 22) / (reach - 22)
      c.lineTo(x, -109 + u * (14 + 26 * Math.sin(u * 6 - t * 0.28 + j * 1.25)))
    }
    c.strokeStyle = ['#7b34dd', '#f547ce', '#ffbd4c', '#42fcac', '#afff42'][j]
    c.globalAlpha = 0.76
    c.lineWidth = 7
    c.stroke()
  }
  c.globalAlpha = 1
  for (let j = 0; j < 4; j++) {
    const u = (t / 16 + j / 4) % 1
    stamp(c, 'leaf', 34 + u * (reach - 34), -105 + u * 24 * Math.sin(t * 0.18 + j), 1 + 1.65 * u)
  }
  c.restore()
}
let waves: HTMLCanvasElement | undefined
export function atmosphere(c: Pen, m: Match, t: number, motion: boolean) {
  if (m.phase !== 'playing') return
  const active = m.players.find((p) => !p.profile.sprites && p.profile.rig === 'coca' && p.action?.key === 'super')
  // The opponent caused the condition. Only Coca bends the whole screen.
  const tripping = m.players.some((p, i) => p.condition?.kind === 'haze' && !m.players[1 - i].profile.sprites)
  if (active) {
    const f = active.action!.age - active.moves.super.start
    const alpha = clamp(Math.min((f + 16) / 14, (active.moves.super.active + 13 - f) / 14), 0, 1)
    if (alpha > 0) {
      c.save()
      c.globalAlpha = 0.9 * alpha
      kaleidoscope(c, t, motion)
      c.restore()
    }
  } else if (tripping) {
    c.save()
    const left = Math.max(...m.players.map((p) => (p.condition?.kind === 'haze' ? p.condition.left : 0)))
    const amp = Math.min(1, left / 25)
    const width = c.canvas.width / 2
    if (motion) {
      if (!waves || waves.width !== width) {
        waves = document.createElement('canvas')
        waves.width = width
        waves.height = 360
      }
      waves.getContext('2d')!.drawImage(c.canvas, 0, 0, width, 360)
      c.save()
      c.setTransform(2, 0, 0, 2, 0, 0)
      for (let y = 0; y < 360; y += 4)
        c.drawImage(
          waves,
          0,
          y,
          width,
          4,
          amp * 6 * Math.sin(t * 0.074 + y * 0.059) - 6,
          y,
          width + 12,
          4,
        )
      c.restore()
    }
    c.globalAlpha = 0.18 * amp
    c.fillStyle = '#af24e3'
    c.fillRect(320 - width / 2, 0, width, 360)
    c.restore()
  }
  for (const p of m.players)
    if (p.cloud) {
      // A custom fighter leaves a plain mist in their own accent color.
      const accent = p.profile.sprites?.accent
      c.save()
      c.translate(p.cloud.x, 310)
      for (let j = 0; j < 27; j++) {
        const y = (j * 31 + t * 0.91) % 120,
          x = 47 * Math.sin(j * 27 + y / 32)
        c.globalAlpha = 0.49 * (1 - y / 135) * Math.min(1, p.cloud.life / 28)
        oval(c, x, -y, 22, 18, accent ? (j % 2 ? accent : '#eef4ff') : j % 2 ? '#40d789' : '#c4ff63')
      }
      c.fillStyle = accent ?? '#91fa56'
      c.globalAlpha = 0.8 * Math.min(1, p.cloud.life / 28)
      c.fillRect(-65, -1, 130, 3)
      c.restore()
    }
}
