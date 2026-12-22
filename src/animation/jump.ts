import { clamp, poses, rules as R } from '../core/content.ts'
import type { Pose } from '../core/content.ts'
import type { Fighter } from '../combat/combat.ts'
import { drawCel } from './sprites.ts'
import { drawStance, skinFor } from './stance.ts'
import type { Detail } from './skin.ts'

// Loose details in the original 224px jump drawing. Displacement falls off
// towards the attachment point. Both costumes share the same landmarks.
type Style = {
  lift: number
  lean: number
  bend: number
  driveX: number
  ground: Detail[]
  details: Detail[]
}
const styles: Record<string, Style> = {
  churumbel: {
    lift: 26,
    lean: 0.13,
    bend: 13,
    driveX: 9,
    ground: [
      [115, 40, 16, 1.5],
      [112, 96, 16, 1.6],
    ],
    details: [
      [107, 75, 18, 2],
      [103, 125, 17, 1.8],
    ],
  },
  aj: {
    lift: 19,
    lean: 0.16,
    bend: 11,
    driveX: 6,
    ground: [
      [115, 38, 19, 2.4],
      [96, 124, 16, 2],
    ],
    details: [
      [126, 61, 24, 2.7],
      [83, 138, 20, 3],
    ],
  },
  coca: {
    lift: 32,
    lean: 0.09,
    bend: 12,
    driveX: 11,
    ground: [
      [99, 60, 15, 2.5],
      [139, 36, 14, 1.3],
    ],
    details: [
      [97, 103, 15, 2.6],
      [142, 86, 14, 1.4],
      [80, 176, 18, 2],
    ],
  },
  seba: {
    lift: 27,
    lean: 0.09,
    bend: 10,
    driveX: -10,
    ground: [
      [112, 43, 17, 1.8],
      [81, 141, 18, 2.2],
    ],
    details: [
      [110, 81, 18, 2],
      [69, 152, 22, 3.2],
    ],
  },
  pilar: {
    lift: 20,
    lean: 0.12,
    bend: 10,
    driveX: 6,
    ground: [
      [88, 90, 22, 3.8],
      [85, 150, 22, 3.1],
    ],
    details: [
      [86, 110, 29, 5],
      [65, 162, 36, 6.5],
      [113, 132, 17, 1.4],
    ],
  },
  lazaro: {
    lift: 37,
    lean: 0.14,
    bend: 12,
    driveX: -1,
    ground: [
      [88, 26, 13, 1.6],
      [80, 102, 24, 3.8],
    ],
    details: [
      [98, 82, 13, 2],
      [73, 135, 25, 3.5],
      [66, 158, 14, 2],
    ],
  },
  juan: {
    lift: 38,
    lean: 0.1,
    bend: 13,
    driveX: -12,
    ground: [[96, 61, 24, 2.8]],
    details: [
      [91, 117, 25, 3.5],
      [130, 95, 14, 1.3],
    ],
  },
  fedUp: {
    lift: 22,
    lean: 0.17,
    bend: 15,
    driveX: -8,
    ground: [[88, 83, 24, 3.2]],
    details: [
      [85, 122, 22, 4],
      [115, 94, 15, 1.4],
    ],
  },
  emilio: {
    lift: 29,
    lean: 0.15,
    bend: 13,
    driveX: 7,
    ground: [
      [111, 36, 19, 2.2],
      [78, 136, 18, 3.3],
    ],
    details: [
      [103, 78, 19, 3],
      [94, 109, 16, 2],
      [59, 163, 19, 3.5],
    ],
  },
  paco: {
    lift: 23,
    lean: 0.12,
    bend: 11,
    driveX: 14,
    ground: [
      [89, 73, 18, 2.7],
      [70, 171, 24, 4.2],
    ],
    details: [
      [97, 87, 20, 4],
      [51, 176, 41, 7],
    ],
  },
  fede: {
    lift: 26,
    lean: 0.19,
    bend: 12,
    driveX: -6,
    ground: [
      [112, 43, 20, 3.1],
      [96, 131, 18, 2.2],
    ],
    details: [
      [103, 81, 22, 3.6],
      [60, 160, 20, 3],
    ],
  },
}

function ease(value: number) {
  const t = clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

// The same loose fabric, hair and straps settle as the knees straighten
// after a knockdown. Leave both feet planted until movement takes over.
export function settleStance(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  p: Fighter,
  size: number,
  t: number,
) {
  const id = p.profile.rig
  const style = styles[p.angry ? 'fedUp' : id]
  drawStance(c, img, id, p.angry ? 'fedUp' : 'idle', size, t / 12, p.id, undefined, {
    bend: Math.min(16, style.bend) * (1 - ease(t)),
    details: style.ground,
    settle: Math.sin(t * 5.5) * (1 - t),
  })
}

// The simulation is already airborne during the short anticipation drawing.
// Never consume an input tick, move a hitbox or wait for a landing animation.
export function jumpFrame(p: Fighter, tick: number, fraction: number) {
  const f = p.flight
  if (!f || p.stun || p.guard || p.down) return
  if (f.landed !== undefined) {
    const age = tick - f.landed + fraction
    if (age >= 10 || p.action || p.low) return
    const bend = age < 2 ? ease(age / 2) : 1 - ease((age - 2) / 8)
    return { phase: 'land', bend: bend * f.force, age, force: f.force } as const
  }
  const age = tick - f.start + fraction
  if (age < 2.5) return { phase: 'flex', bend: Math.sin((age * Math.PI) / 2.5), age } as const
  if (age < 7) return { phase: 'push', age } as const
  const speed = p.vy + R.gravity * (1 - fraction)
  return { phase: speed > 0 ? 'rise' : 'fall', age, speed } as const
}

export function drawJump(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  p: Fighter,
  frame: NonNullable<ReturnType<typeof jumpFrame>>,
  size: number,
  tick: number,
  fraction: number,
) {
  const id = p.profile.rig
  const style = styles[p.angry ? 'fedUp' : id]
  const height = p.height + (p.y - p.previousY) * (1 - fraction)
  const rest = p.angry ? 'fedUp' : 'idle'
  const time = (tick + fraction) / R.hz
  c.save()
  if (frame.phase === 'land' || frame.phase === 'flex') {
    c.translate(0, height)
    const step = frame.phase === 'land' && frame.age >= 1 ? p.footwork.sample(fraction) : undefined
    const settle =
      frame.phase === 'land'
        ? Math.sin((frame.age - 1) * 0.87) * (1 - frame.age / 10) ** 2 * frame.force
        : -0.5 * frame.bend
    drawStance(c, image, id, rest, size, time, p.id, step, {
      bend: style.bend * frame.bend,
      details: style.ground,
      settle,
    })
  } else if (frame.phase === 'fall' && height < 12) {
    drawStance(c, image, id, rest, size, time, p.id)
  } else if (frame.phase === 'push' || (frame.phase === 'fall' && height < 49)) {
    // Reach down with one foot before opening into the two-foot landing.
    const pose: Pose = id === 'juan' ? (p.angry ? 'stalk' : 'walk') : 'knee'
    if (frame.phase === 'push') {
      c.translate(style.driveX, height * (1 - ease((frame.age - 2.5) / 4.5)))
    } else {
      c.translate(style.driveX * 0.7, -65)
      c.rotate(-style.lean * 0.65 * ease((height - 12) / 37))
      c.translate(0, 65)
    }
    c.imageSmoothingEnabled = false
    drawCel(c, image, poses[pose], -size / 2, -size, size)
  } else {
    const pose = p.angry ? 'angryJump' : 'jump'
    const skin = skinFor(image, poses[pose], id)
    const travel = clamp((p.vx * p.face) / R.walk, -1, 1)
    const speed = clamp(frame.speed / R.jump, -1, 1)
    const tuck = ease((height - 28) / 64)
    // Keep the head on the arc when switching between extended and tucked legs.
    const lift = style.lift * (1 - 0.35 * tuck)
    const angle = style.lean * (speed * 1.25 + 0.32 * travel)
    c.translate(0, -lift - 58)
    c.rotate(angle)
    c.translate(0, 58)
    for (const point of skin.joints) {
      point.x = point.u
      point.y = point.v
    }
    skin.flutter(style.details, -0.58 * travel, speed + 0.12)
    skin.paint(c, size)
  }
  c.restore()
}

const dustColors: Record<string, [string, string]> = {
  bar: ['#af7759', '#ffe0ac'],
  islantilla: ['#cc8542', '#fff0bc'],
  colombinas: ['#935c71', '#ffcf98'],
  malpica: ['#745e8f', '#ccb5e5'],
}

export type Landing = { x: number; force: number; age: number; body: boolean }

// Two low pixel clouds part at the soles. Keep their origin at the contact
// point even when the player starts walking on the next tick.
export function drawDust(c: CanvasRenderingContext2D, arena: string, cloud: Landing) {
  const [shade, light] = dustColors[arena]
  const { age, x, force, body } = cloud
  c.save()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const t = clamp((age - i * 0.68) / (13 + (i % 3)), 0, 1)
      if (!t || t === 1) continue
      const spread = 1 - (1 - t) ** 2
      const width = Math.max(3, Math.ceil((12 - i) * force * (1 - 0.6 * t)))
      const h = Math.ceil((4 + ((i * 3) % 5)) * force * Math.sin(Math.PI * t))
      const origin = body ? 37 : 19
      const cx = Math.round(x + side * (origin + i * 3 + spread * ((body ? 70 : 51) - 8 * i) * force))
      const y = R.ground - Math.round(t * (i % 2 ? 11 : 4) * force)
      c.globalAlpha = (1 - t * t) * 0.82
      c.fillStyle = shade
      c.fillRect(cx - width, y - h, width * 2, h)
      c.fillStyle = light
      c.fillRect(cx - width + 2, y - h - 2, width * 2 - 4, Math.ceil(h * 0.55) + 1)
      c.fillRect(cx + side * width, y - h - 4 - i, 2, 2)
    }
  }
  c.restore()
}
