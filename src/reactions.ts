import type { Fighter } from './combat.ts'
import { clamp, poses, rules as R } from './content.ts'
import { gaits } from './gaits.ts'
import { drawCel } from './sprites.ts'
import { drawGuard, drawRecoil, drawStance, skinFor } from './stance.ts'

type Pen = CanvasRenderingContext2D
// Each row contains the gut hit, seated recovery and one-knee recovery.
// The lower half is the same art in mirror-match colours.
const rows: Record<string, number> = {
  churumbel: 0,
  aj: 1,
  coca: 2,
  seba: 3,
  pilar: 4,
  lazaro: 5,
  juan: 6,
  emilio: 7,
  paco: 8,
  fede: 9,
}

export function recoveryRow(id: string, alternate: boolean) {
  return rows[id] + (alternate ? 10 : 0)
}

function ease(t: number) {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

function footing(c: Pen, img: HTMLImageElement, p: Fighter, size: number, t: number) {
  const leg = p.reaction!.response === 'leg'
  const gait = gaits[p.angry ? 'fedUp' : p.profile.id]
  const arc = (u: number) => Math.sin(Math.PI * clamp(u, 0, 1)) ** 2
  // Catch the body on the rear foot, then bring the lead foot back under it.
  const rear = leg ? 0 : arc(t * 2)
  const front = leg ? 1 - ease(t) : arc(t * 2 - 1)
  const flex = leg ? 1 - ease((t - 0.18) / 0.82) : 1 - ease(t)
  const lift = 4 + gait.lift * 0.55
  const step = {
    rear: { x: -gait.half * 0.7 * rear, lift: rear * lift, roll: -gait.roll * rear },
    front: { x: -gait.half * (leg ? 0.95 : 0.55) * front, lift: front * lift, roll: gait.roll * front },
    lean: -0.85 * flex,
    run: 0,
    brake: 0.55 * flex,
  }
  drawStance(c, img, p.profile.id, p.angry ? 'fedUp' : 'idle', size, t / 4, p.id, step, {
    bend: (leg ? 13 : 5) * flex,
    details: [],
    settle: 0,
  })
}

export function drawReaction(
  c: Pen,
  img: HTMLImageElement,
  sheet: HTMLImageElement,
  p: Fighter,
  size: number,
  fraction: number,
  alternate: boolean,
) {
  const r = p.reaction!
  const row = recoveryRow(p.profile.id, alternate)
  const extra = (frame: number) => drawCel(c, sheet, row * 3 + frame, -size / 2, -size, size)
  const prone = () => drawCel(c, img, poses.ko, -size / 2, -size, size)
  const age = Math.max(0, r.duration - (p.guard || p.stun) - 1 + fraction)
  if (r.response === 'guard') return drawGuard(c, img, size, p, age)

  if (r.grounded !== undefined) {
    const floor = Math.max(0, r.grounded - 1 + fraction)
    // One small bounce, entirely visual. A KO stays down.
    if (!p.hp || floor < 4) {
      const bounce = Math.sin(Math.PI * Math.min(1, floor / 4))
      c.translate(0, -(2 + r.force * 3) * bounce)
      return prone()
    }
    const rise = floor / Math.max(12, r.grounded + p.stun)
    if (rise < 0.54) return extra(1)
    if (rise < 0.8) return extra(2)
    return extra(0)
  }

  if (r.launch) {
    // Use vertical velocity so a slow-motion finish follows the same arc.
    const fall = (R.gravity * (fraction - 1) - p.vy) / r.launch
    if (fall >= 0.58) {
      const drift = 1 - ease((fall - 0.58) / 0.46)
      c.translate(0, -16 * drift)
      c.rotate(0.18 * drift)
      return prone()
    }
    const turn = ease((fall + 0.78) / 1.36)
    // Pivot around the pelvis. Keep the trailing shoe above the floor
    // even during a sweep, which barely lifts the fighter off the ground.
    const angle = 1.04 * turn
    const height = p.height + (1 - fraction) * (p.y - p.previousY)
    const heel = 54 * Math.sin(angle) + 67 * Math.cos(angle)
    c.translate(0, Math.min(-67 + 10 * turn * turn, height - heel))
    c.rotate(-angle)
    c.translate(0, 67)
    if (r.response === 'leg' && fall < -0.48) return footing(c, img, p, size, 0)
    if (r.response === 'body' && fall < -0.48) return extra(0)
  } else {
    if (r.response === 'leg') return footing(c, img, p, size, age / r.duration)
    if (r.response === 'body') {
      const skin = skinFor(sheet, row * 3, 'reactions')
      const fold = 1 - ease((age - 3) / (r.duration - 3))
      const angle = 0.15 * fold - 0.09
      const sin = Math.sin(angle),
        cos = Math.cos(angle) - 1
      for (const point of skin.joints) {
        const { u, v } = point
        const torso = ease((198 - v) / 57)
        point.x = u + torso * ((u - 110) * cos - (v - 144) * sin - 4 * fold)
        point.y = v + torso * ((u - 110) * sin + (v - 144) * cos + 5 * fold)
      }
      return skin.paint(c, size)
    }
    if (!p.height && r.response === 'stagger' && age >= 4)
      return footing(c, img, p, size, (age - 4) / (r.duration - 4))
    if (!p.height && age > r.duration * 0.64) return footing(c, img, p, size, age / r.duration)
  }
  drawRecoil(c, img, size, p, age)
}
