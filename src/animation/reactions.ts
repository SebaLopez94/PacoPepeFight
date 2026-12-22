import type { Fighter } from '../combat/combat.ts'
import { clamp } from '../core/content.ts'
import { cel, paintArcade, arcadeOffset } from './arcade.ts'
import { drawFlight, drawRecovery } from './falls.ts'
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
  const gait = gaits[p.angry ? 'fedUp' : p.profile.rig]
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
  drawStance(c, img, p.profile.rig, p.angry ? 'fedUp' : 'idle', size, t / 4, p.id, step, {
    bend: (leg ? 13 : 5) * flex,
    details: [],
    settle: 0,
  })
}

export function drawReaction(
  c: Pen,
  img: HTMLImageElement,
  art: Record<string, HTMLImageElement>,
  p: Fighter,
  size: number,
  fraction: number,
  alternate: boolean,
) {
  const r = p.reaction!
  const row = recoveryRow(p.profile.rig, alternate)
  const sheet = art.reactions
  const extra = (frame: number) => drawCel(c, sheet, row * 3 + frame, -size / 2, -size, size)
  const age = Math.max(0, r.duration - (p.guard || p.stun) - 1 + fraction)
  const drawings = art['arcade_' + p.profile.rig]
  const impact = (frame: number) =>
    paintArcade(c, drawings, frame, alternate, size, arcadeOffset(p, frame))
  if (r.response === 'guard') return drawGuard(c, img, size, p, age)
  if (r.grounded !== undefined) return drawRecovery(c, img, art, p, row, size, fraction)
  if (r.launch) {
    if (drawFlight(c, art, p, row, size, fraction)) return
    if (r.response === 'leg') return footing(c, img, p, size, 0)
    if (r.response === 'body' && r.attack !== 'grab') return extra(0)
    if (drawings && r.force >= 0.82 && r.attack !== 'grab') return impact(cel.snap)
  } else {
    if (r.response === 'leg') return footing(c, img, p, size, age / r.duration)
    if (r.response === 'body') {
      if (drawings && age < (r.force >= 0.7 ? 7 : 3)) return impact(cel.gut)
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
    if (drawings && !p.height && age < (r.force >= 0.7 ? 6 : 3))
      return impact(r.force >= 0.7 ? cel.snap : cel.flinch)
    if (!p.height && r.response === 'stagger' && age >= 4)
      return footing(c, img, p, size, (age - 4) / (r.duration - 4))
    if (!p.height && age > r.duration * 0.64) return footing(c, img, p, size, age / r.duration)
  }
  drawRecoil(c, img, size, p, age)
}
