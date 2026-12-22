import { arenas, clamp, rules as R } from '../core/content.ts'
import type { Pose } from '../core/content.ts'
import type { Fighter, Match } from '../combat/combat.ts'
import type { Skin } from './skin.ts'
import { stamp } from '../render/effects/stickers.ts'

type Pen = CanvasRenderingContext2D
type Stage = (typeof arenas)[number]['image']
// Near eye, lip, fabric and second seam in the 224 px stance artwork.
// The same landmarks fit both costumes. Torn edges follow the posed mesh.
const anchors: Record<string, number[]> = {
  churumbel: [124, 65, 131, 76, 108, 149, 137, 176],
  aj: [120, 54, 125, 62, 99, 114, 89, 156],
  coca: [125, 50, 128, 63, 105, 111, 135, 154],
  seba: [118, 61, 122, 71, 91, 117, 132, 161],
  pilar: [119, 80, 121, 90, 90, 143, 130, 165],
  lazaro: [119, 36, 124, 47, 105, 112, 118, 141],
  juan: [136, 55, 138, 68, 109, 91, 103, 143],
  emilio: [119, 52, 124, 63, 117, 116, 91, 166],
  paco: [127, 64, 131, 77, 79, 148, 121, 119],
  fede: [121, 60, 123, 71, 102, 120, 133, 164],
}
const lights = {
  bar: ['#ffb34e', '#ff784f', -0.42],
  islantilla: ['#fff0aa', '#ff9b60', 0.56],
  colombinas: ['#ff77bf', '#65cfff', -0.28],
  malpica: ['#58faff', '#ff45bf', 0.33],
} as const
const ink = '#210f2d'
function tear(c: Pen, x: number, y: number, level: number) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.45)
  c.fillStyle = '#261527ad'
  c.fillRect(-10, -2, 18, 5)
  c.fillRect(-6, 4, 12, 2)
  c.fillStyle = '#ead1a8'
  c.fillRect(-8, 2, 6, 1.5)
  c.fillRect(2, 1, 7, 1.5)
  c.fillRect(-4, 6, 6, 1)
  if (level > 1) {
    c.fillStyle = '#130a1f'
    c.fillRect(-8, -3, 14, 5)
    c.fillRect(-5, -5, 9, 3)
    c.fillStyle = '#c97252'
    c.fillRect(-6, -2, 10, 3)
    c.fillStyle = '#ffcb90'
    c.fillRect(-4, 0, 6, 1)
    c.fillStyle = '#ffe3bb'
    c.fillRect(-6, 2, 1.5, 4)
    c.fillRect(2, 2, 1.5, 3)
  }
  c.restore()
}

type Joint = Skin['joints'][number]
const attached = new WeakMap<Skin, Joint[]>()
function marks(c: Pen, p: Fighter, skin: Skin, level: number, pant: number) {
  const a = anchors[p.profile.rig]
  let points = attached.get(skin)
  if (!points) {
    points = []
    for (let i = 0; i < 8; i += 2) {
      let best = Infinity
      for (const v of skin.joints) {
        const d = (v.u - a[i]) ** 2 + (v.v - a[i + 1]) ** 2
        if (d < best) {
          best = d
          points[i / 2] = v
        }
      }
    }
    attached.set(skin, points)
  }
  const [eye, mouth, shirt, leg] = points
  tear(c, a[4] + shirt.x - shirt.u, a[5] + shirt.y - shirt.v, level)
  if (level > 1) tear(c, a[6] + leg.x - leg.u, a[7] + leg.y - leg.v, level - 1)
  c.save()
  c.translate(a[0] + eye.x - eye.u, a[1] + eye.y - eye.v)
  c.fillStyle = level === 1 ? '#9334547a' : '#572450b5'
  c.fillRect(-7, 1, 10, 4)
  c.fillRect(-5, 4, 6, 3)
  if (level > 1) {
    c.fillStyle = '#8f1b30'
    c.fillRect(-8, -8, 6, 2)
    c.fillRect(-4, -7, 2, 5)
    c.fillStyle = '#ffcfa5'
    c.fillRect(-8, -6, 4, 1)
    c.fillStyle = '#a4f6ff'
    c.fillRect(-10, 1 + pant * 4, 2, 4)
    c.fillRect(-11, 3 + pant * 4, 1, 2)
  }
  if (level === 3) {
    c.fillStyle = ink
    c.fillRect(-3, -1, 7, 2)
    c.fillRect(-5, -3, 5, 2)
  }
  c.restore()
  if (level > 1) {
    const x = a[2] + mouth.x - mouth.u,
      y = a[3] + mouth.y - mouth.v
    c.fillStyle = '#9e2335'
    c.fillRect(x - 4, y, 2, 5)
    if (level === 3) {
      c.fillStyle = ink
      c.fillRect(x - 4, y - 1, 8, 2 + 3 * pant)
      c.fillStyle = '#ffe2c9'
      c.fillRect(x - 2, y - 1, 5, 1.3)
    }
  }
}

function layer() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 320
  return canvas.getContext('2d')!
}
// Reuse one transparent surface per renderer. Grade only the actual silhouette,
// then project that same alpha onto the floor, including airborne poses.
export class Wardrobe {
  private body = layer()
  private casts = layer()
  private light = new Map<Stage, CanvasGradient>()
  private shadow = new Map<Stage, CanvasGradient>()
  begin() {
    const c = this.body
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, 320, 320)
    c.setTransform(224 / 170, 0, 0, 224 / 170, 160, 262)
    return c
  }
  paint(
    c: Pen,
    p: Fighter,
    stage: Stage,
    mix: number,
    t: number,
    pose: Pose,
    offset: number,
    skin?: Skin,
  ) {
    const b = this.body
    const light = lights[stage]
    const ratio = p.hp / R.life
    const level = ratio <= 0.25 ? 3 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 1 : 0
    b.save()
    b.globalCompositeOperation = 'source-atop'
    b.translate(offset, 0)
    b.scale(170 / 224, 170 / 224)
    b.translate(-112, -224)
    if (level) {
      if (skin) marks(b, p, skin, level, 0.5 + 0.5 * Math.sin(t * 0.116 + p.id))
      else if (!p.reaction && pose !== 'ko') {
        const low = p.low || pose === 'sweep'
        const tuck = p.action?.air || pose === 'jump'
        const bare = p.profile.rig === 'churumbel'
        tear(b, pose === 'kick' ? 83 : 107, low ? 153 : tuck ? 154 : bare ? 147 : 116, level)
        if (level > 1) tear(b, 124, low ? 182 : tuck || bare ? 169 : 157, level - 1)
      }
    }
    b.restore()
    b.save()
    b.resetTransform()
    b.globalCompositeOperation = 'source-atop'
    if (!this.light.has(stage)) {
      const key = b.createLinearGradient(64, 46, 213, 211)
      key.addColorStop(0, light[0] + 'c9')
      key.addColorStop(0.42, light[0] + '1d')
      key.addColorStop(0.68, '#30194309')
      key.addColorStop(1, light[1] + '55')
      this.light.set(stage, key)
      const floor = this.casts.createLinearGradient(0, 0, 0, 270)
      floor.addColorStop(0, '#1b102d33')
      floor.addColorStop(1, '#130d27ed')
      this.shadow.set(stage, floor)
    }
    if (p.face * light[2] > 0) {
      b.translate(320, 0)
      b.scale(-1, 1)
    }
    b.globalAlpha = 0.54 + 0.25 * mix + (stage === 'malpica' ? 0.14 * Math.sin(t * 0.065) : 0)
    b.fillStyle = this.light.get(stage)!
    b.fillRect(0, 0, 320, 320)
    b.restore()
    const shade = this.casts
    shade.clearRect(0, 0, 320, 320)
    shade.drawImage(b.canvas, 0, 0)
    shade.globalCompositeOperation = 'source-in'
    shade.fillStyle = this.shadow.get(stage)!
    shade.fillRect(0, 0, 320, 320)
    shade.globalCompositeOperation = 'source-over'
    const unit = 170 / 224
    const slope = light[2] * (1 + mix * 0.45) + (0.11 * (p.x - 320)) / 320
    c.save()
    c.translate(0, p.height)
    c.globalAlpha = clamp(0.65 - p.height / 285, 0.13, 0.65)
    c.transform(1, 0, -slope * p.face, -0.13, slope * p.face * p.height, 0.09 * p.height)
    c.drawImage(shade.canvas, -160 * unit, -262 * unit, 320 * unit, 320 * unit)
    c.restore()
    c.drawImage(b.canvas, -160 * unit, -262 * unit, 320 * unit, 320 * unit)
  }
}

// Pixel props are small enough to stay clear of both silhouettes. Loose items
// come from pockets and straps, leaving the permanent outfit intact.
type Prop = 'ring' | 'yen' | 'cog' | 'mate' | 'pass' | 'keys' | 'pen' | 'headset' | 'tissue' | 'shell'
const loot: Record<string, Prop> = {
  churumbel: 'ring',
  aj: 'tissue',
  coca: 'shell',
  seba: 'yen',
  pilar: 'pen',
  lazaro: 'pass',
  juan: 'keys',
  emilio: 'headset',
  paco: 'cog',
  fede: 'mate',
}
function accessory(c: Pen, prop: Prop) {
  c.fillStyle = ink
  switch (prop) {
    case 'pen':
      c.fillRect(-10, -2, 20, 5)
      c.fillStyle = '#ff2848'
      c.fillRect(-8, -1, 15, 3)
      c.fillStyle = '#fff'
      c.fillRect(6, -1, 3, 2)
      c.fillRect(-8, -2, 7, 1)
      break
    case 'pass':
      c.fillRect(-10, -6, 20, 12)
      c.fillStyle = '#ffecc2'
      c.fillRect(-9, -5, 18, 10)
      c.fillStyle = '#fb581f'
      c.fillRect(-9, -5, 18, 3)
      c.fillStyle = ink
      for (let j = 0; j < 4; j++) c.fillRect(j * 2 - 7, -1, 1, 5)
      c.fillRect(3, 0, 4, 2)
      break
    case 'keys':
      stamp(c, 'ring', -4, -3, 0.85)
      c.fillStyle = '#ffcf43'
      c.fillRect(-3, 0, 10, 3)
      c.fillRect(4, 2, 2, 3)
      c.fillStyle = '#b9daf1'
      c.fillRect(-5, 0, 3, 9)
      c.fillRect(-4, 6, 5, 2)
      break
    case 'headset':
      c.lineWidth = 4
      c.strokeStyle = ink
      c.beginPath()
      c.arc(0, 0, 8, Math.PI, 2 * Math.PI)
      c.stroke()
      for (const x of [-10, 5]) {
        c.fillRect(x, -2, 6, 9)
        c.fillStyle = '#ff952a'
        c.fillRect(x + 1, -1, 4, 6)
        c.fillStyle = ink
      }
      break
    case 'tissue':
      c.fillStyle = '#fff8e0'
      c.fillRect(-7, -6, 13, 11)
      c.fillStyle = '#a1cce8'
      c.fillRect(-6, 3, 10, 2)
      c.fillRect(-5, -4, 2, 8)
      break
    case 'shell':
      c.fillRect(-7, -4, 14, 9)
      c.fillStyle = '#ff966f'
      c.fillRect(-6, -3, 12, 7)
      c.fillStyle = '#ffeab9'
      for (let x = -4; x < 6; x += 3) c.fillRect(x, -4, 2, 5)
      break
    default:
      stamp(c, prop, 0, 0, 1.35)
  }
}
type Piece = {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  prop?: Prop
  spit?: boolean
  bounce: boolean
}
export class Debris {
  private live: Piece[] = []
  private pool: Piece[] = []
  private lost = [0, 0]
  private round = 0
  hit(m: Match) {
    if (m.round !== this.round) {
      this.round = m.round
      this.lost.fill(0)
      this.pool.push(...this.live)
      this.live.length = 0
    }
    for (const ev of m.events) {
      if (ev.kind !== 'hit' || (ev.force ?? 0) < 0.74) continue
      const p = m.players[ev.player],
        dir = ev.direction ?? -p.face
      const level = p.hp <= 0.25 * R.life ? 2 : p.hp <= 0.65 * R.life ? 1 : 0
      const drop = level > this.lost[p.id]
      if (drop) this.lost[p.id] = level
      for (let i = drop ? -1 : 0; i < 9; i++) {
        const d = this.pool.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, age: 0, bounce: false }
        d.prop = i < 0 ? loot[p.profile.rig] : undefined
        d.spit = i >= 0 && i < 3
        d.x = p.x + (d.spit ? 17 : 8) * p.face
        d.y = p.y - p.hurtbox.h * (i < 0 ? 0.69 : 0.86)
        d.vx = (i < 0 ? 3.15 : i < 3 ? -1.8 - i * 0.8 : 1 + i * 0.58) * dir
        d.vy = i < 0 ? -6.5 : -0.4 - ((i * 7 + m.tick) % 11) * 0.4
        d.age = 0
        d.bounce = false
        this.live.push(d)
      }
    }
  }
  draw(c: Pen, dt: number) {
    let count = 0
    for (const d of this.live) {
      d.age += dt
      d.x += d.vx * dt
      d.y += (d.vy + 0.13 * dt) * dt
      d.vy += 0.26 * dt
      if (d.prop && d.y > R.ground - 4) {
        d.y = R.ground - 4
        d.vy = d.bounce ? 0 : -d.vy * 0.35
        d.vx *= d.bounce ? 0 : 0.56
        d.bounce = true
      }
      const left = (d.prop ? 103 : 19) - d.age
      if (left <= 0) {
        this.pool.push(d)
        continue
      }
      c.save()
      c.globalAlpha = Math.min(1, left / 9)
      c.translate(d.x, d.y)
      if (d.prop) {
        c.rotate(d.x * 0.08)
        accessory(c, d.prop)
      } else {
        c.rotate(Math.atan2(d.vy, d.vx))
        c.fillStyle = d.spit ? '#fffcec' : '#75d9ff'
        c.fillRect(d.spit ? -6 : -3, 0, d.spit ? 7 : 4, 1.3)
        c.fillStyle = '#fff'
        c.fillRect(0, -0.6, 2, 2)
      }
      c.restore()
      this.live[count++] = d
    }
    this.live.length = count
  }
}
