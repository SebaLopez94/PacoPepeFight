import type { Fighter } from '../combat/combat.ts'
import { clamp, poses, rules as R } from '../core/content.ts'
import { riseTicks } from './gaits.ts'
import { drawCel, tile } from './sprites.ts'
import { settleStance } from './jump.ts'

type Pen = CanvasRenderingContext2D
type Art = Record<string, HTMLImageElement>
type Reaction = NonNullable<Fighter['reaction']>

function ease(t: number) {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// Normalise against the remaining trajectory, including a target caught
// above the ground. The KO clock runs at a variable fraction of a tick.
export function flightProgress(p: Fighter, fraction: number) {
  const r = p.reaction!
  if (r.grounded !== undefined) return 1
  const age = (r.launch! - p.vy) / R.gravity
  const v = p.vy + R.gravity / 2
  const left = (v + Math.sqrt(v * v + 2 * R.gravity * p.height)) / R.gravity
  return clamp((age - (1 - fraction) * (r.step ?? 0)) / (age + left), 0, 1)
}

export function fallStyle(r: Reaction) {
  if (r.attack === 'grab') return 'throw'
  if (r.attack === 'upper') return 'upper'
  if (r.response === 'leg') return 'sweep'
  return 'drive'
}

// Each drawing has its own support point. Keep the whole silhouette intact
// and rotate around the pelvis as the knees come up.
function airCel(
  c: Pen,
  img: HTMLImageElement,
  index: number,
  size: number,
  hip: number,
  lift: number,
  angle: number,
  height: number,
  span = 76,
) {
  // The tucked heel is right below the pelvis. Once the legs extend the
  // supporting point can be as far out as either end of the drawing.
  const clearance = span * Math.abs(Math.sin(angle)) + hip * (Math.cos(angle) - 1)
  c.translate(0, -hip - Math.max(lift, clearance - height))
  c.rotate(angle)
  c.translate(0, hip)
  drawCel(c, img, index, -size / 2, -size, size)
}

// Return false during the original hit pose, before the feet leave the floor.
export function drawFlight(c: Pen, art: Art, p: Fighter, row: number, size: number, fraction: number) {
  const r = p.reaction!
  const t = flightProgress(p, fraction)
  const kind = fallStyle(r)
  const sweep = kind === 'sweep',
    upper = kind === 'upper',
    thrown = kind === 'throw'
  const start = upper ? 0.26 : thrown ? 0 : 0.18
  const height = p.height + (1 - fraction) * (p.y - p.previousY)
  const tilt = upper ? 0.12 : thrown ? 0.25 : 0.18
  const first = row * 3
  if (t < start) {
    if (!sweep) {
      c.translate(0, -65)
      c.rotate(-tilt * ease(t / start))
      c.translate(0, 65)
    }
    return false
  }
  const tuck = upper ? 0.57 : thrown ? 0.41 : 0.47
  const contact = sweep ? 0.83 : upper ? 0.77 : 0.86
  if (t < tuck) {
    const u = ease((t - start) / (tuck - start))
    c.translate(-5 * (1 - u), 0)
    airCel(c, art.tumble, first, size, 55, 7 - u * 5, -0.05 - u * (thrown ? 0.52 : 0.39), height, 32)
  } else if (t < contact) {
    const u = ease((t - tuck) / (contact - tuck))
    airCel(
      c,
      art.tumble,
      first + 1,
      size,
      32,
      24 * (1 - u),
      0.12 - u * (sweep ? 0.02 : thrown ? 0.61 : 0.46),
      height,
      52,
    )
  } else {
    const u = ease((t - contact) / (1 - contact))
    if (sweep) airCel(c, art.reactions, first + 1, size, 29, 0, -0.12 * (1 - u), height)
    else
      airCel(
        c,
        art.tumble,
        first + 2,
        size,
        24,
        (thrown ? 13 : 7) * (1 - u),
        (thrown ? -0.22 : upper ? -0.17 : 0.04) * (1 - u),
        height,
      )
  }
  return true
}

export function drawRecovery(
  c: Pen,
  img: HTMLImageElement,
  art: Art,
  p: Fighter,
  row: number,
  size: number,
  fraction: number,
) {
  const r = p.reaction!
  const floor = Math.max(0, r.grounded! - (1 - fraction) * (r.step ?? 1))
  const kind = fallStyle(r)
  const sweep = kind === 'sweep'
  const ko = p.hp === 0
  // Keep the hip close to the floor as the supporting hand takes the weight.
  const duration = r.roll ? 10 : riseTicks[p.profile.rig]
  const rebound = r.roll ? 2 : kind === 'upper' ? 6 : 5
  if (r.roll) c.rotate(0.13 * r.roll * p.face * Math.sin(Math.PI * Math.min(floor / duration, 1)))
  const t = Math.min(1, floor / rebound)
  const rise = clamp((floor - rebound) / (duration - rebound), 0, 1)
  const distance = r.roll ? 0 : kind === 'drive' ? 12 : kind === 'throw' ? 8 : sweep ? 5 : 3
  // Transfer the weight back over the knee while bracing. The final defeat
  // drawing is rooted at the simulation position, even against a wall.
  const settle = ko ? ease((floor - 16) / 12) : ease(rise)
  const slide = distance * (1 - (1 - Math.min(1, floor / 9)) ** 3) * (1 - settle)
  const room = r.direction > 0 ? R.width - R.edge - p.x : p.x - R.edge
  c.translate(p.face * r.direction * Math.min(slide, Math.max(0, room)), 0)
  const first = row * 3
  if (t < 1) {
    const lift = 4 * t * (1 - t) * r.force * (sweep ? 2 : ko ? 3.5 : 4.5)
    c.translate(0, -lift)
    if (sweep && t < 0.34) return drawCel(c, art.reactions, first + 1, -size / 2, -size, size)
    if (sweep && t < 0.76) return drawCel(c, art.rise, first + 1, -size / 2, -size, size)
    if (t < 0.72) {
      const angle = Math.sin(t * Math.PI) * -0.095
      return airCel(c, art.tumble, first + 2, size, 25, 0, angle, lift)
    }
  }
  // Roll onto the hip, then prop up on the hand before the individual
  // kneeling defeat. Never pop straight from lying flat to a standing pose.
  if (ko && floor >= 24) return c.drawImage(art.brace, 0, row * tile, tile, tile, -size / 2, -size, size, size)
  if (ko && floor >= 20) return drawCel(c, art.reactions, first + 1, -size / 2, -size, size)
  if (ko && floor >= 16) return drawCel(c, art.rise, first + 1, -size / 2, -size, size)
  if (ko && floor >= rebound + 4) return drawCel(c, img, poses.ko, -size / 2, -size, size)
  if (ko || rise < 0.11) return drawCel(c, art.rise, first, -size / 2, -size, size)
  if (rise < 0.23) return drawCel(c, art.rise, first + 1, -size / 2, -size, size)
  if (rise < 0.35) return drawCel(c, art.reactions, first + 1, -size / 2, -size, size)
  // Rock the weight over the knees before moving the supporting hand.
  if (rise < 0.5) {
    c.translate(9 * ease((rise - 0.35) / 0.15) - 6, 0)
    return c.drawImage(art.brace, 0, row * tile, tile, tile, -size / 2, -size, size, size)
  }
  if (rise < 0.67) {
    const support = !sweep && (duration >= 24 || p.profile.rig === 'pilar') ? art.reactions : art.rise
    return drawCel(c, support, first + 2, -size / 2, -size, size)
  }
  if (rise < 0.8) return drawCel(c, art.reactions, first, -size / 2, -size, size)
  settleStance(c, img, p, size, (rise - 0.8) / 0.2)
}
