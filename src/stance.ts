import { clamp, poses } from './content.ts'
import { tile } from './sprites.ts'
import { Skin } from './skin.ts'
import type { Foot, Footwork } from './footwork.ts'

type Leg = [hipX: number, kneeX: number, kneeY: number, ankleX: number, ankleY: number, bend: number]
type Rig = {
  hip: number
  rear: Leg
  front: Leg
  neck: number
  hands?: [number, number, number, number]
  breath: number
  shift: number
  guard: number
}

// Landmarks in 224px cel space, shared by both costumes. The direction of
// each knee comes from its silhouette, not the direction of travel.
const rigs: Record<string, Rig> = {
  churumbel: {
    hip: 149,
    rear: [103, 86, 174, 66, 205, -1],
    front: [125, 144, 174, 141, 203, 1],
    neck: 85,
    hands: [112, 100, 152, 94],
    breath: 2.5,
    shift: 2.8,
    guard: 2.5,
  },
  aj: {
    hip: 145,
    rear: [100, 82, 171, 62, 204, -1],
    front: [121, 143, 169, 148, 204, 1],
    neck: 77,
    hands: [109, 90, 142, 85],
    breath: 2.2,
    shift: 2.5,
    guard: 2.2,
  },
  coca: {
    hip: 143,
    rear: [103, 82, 169, 65, 207, -1],
    front: [126, 144, 168, 143, 205, 1],
    neck: 72,
    hands: [110, 91, 146, 82],
    breath: 3.3,
    shift: 2,
    guard: 1.6,
  },
  seba: {
    hip: 146,
    rear: [101, 82, 173, 66, 205, -1],
    front: [120, 139, 172, 146, 205, 1],
    neck: 78,
    hands: [116, 91, 139, 85],
    breath: 2.7,
    shift: 2.4,
    guard: 1.9,
  },
  pilar: {
    hip: 151,
    rear: [100, 82, 175, 67, 205, -1],
    front: [118, 136, 172, 145, 205, 1],
    neck: 101,
    hands: [104, 122, 140, 106],
    breath: 2.9,
    shift: 2,
    guard: 1.5,
  },
  lazaro: {
    hip: 135,
    rear: [100, 91, 161, 81, 202, 1],
    front: [119, 126, 161, 124, 202, 1],
    neck: 66,
    hands: [114, 82, 137, 72],
    breath: 2.4,
    shift: 1.8,
    guard: 1.9,
  },
  juan: {
    hip: 131,
    rear: [103, 98, 161, 87, 205, 1],
    front: [121, 121, 161, 114, 204, 1],
    neck: 75,
    breath: 3.6,
    shift: 1.5,
    guard: 0,
  },
  emilio: {
    hip: 148,
    rear: [102, 83, 175, 68, 201, -1],
    front: [123, 139, 173, 139, 202, 1],
    neck: 77,
    hands: [106, 91, 142, 79],
    breath: 2.35,
    shift: 3,
    guard: 2.6,
  },
  fede: {
    hip: 142,
    rear: [100, 79, 170, 61, 205, -1],
    front: [122, 146, 170, 153, 205, 1],
    neck: 80,
    hands: [110, 93, 145, 88],
    breath: 2.7,
    shift: 2.5,
    guard: 2.1,
  },
  paco: {
    hip: 149,
    rear: [104, 80, 173, 65, 204, -1],
    front: [125, 144, 174, 139, 201, 1],
    neck: 90,
    hands: [98, 112, 162, 94],
    breath: 3.05,
    shift: 2.1,
    guard: 1.25,
  },
  fedUp: {
    hip: 137,
    rear: [80, 91, 170, 72, 206, 1],
    front: [103, 121, 168, 109, 202, 1],
    neck: 93,
    breath: 2.15,
    shift: 2,
    guard: 0,
  },
}

const skins = new WeakMap<HTMLImageElement, Map<number, Skin>>()
function skinFor(image: HTMLImageElement, index: number, id: string) {
  let atlas = skins.get(image)
  if (!atlas) skins.set(image, (atlas = new Map()))
  let skin = atlas.get(index)
  if (!skin) {
    const split =
      id !== 'juan'
        ? undefined
        : index === poses.fedUp
          ? (v: number) => (v < 160 ? 0 : v < 180 ? 104 : 96)
          : (v: number) =>
              v < 164
                ? 0
                : v < 182
                  ? Math.round(109 - (v - 164) * 0.4)
                  : v < 215
                    ? 103
                    : Math.min(106, 104 + v - 215)
    skin = new Skin(image, index, split)
    atlas.set(index, skin)
  }
  return skin
}

const smooth = (t: number) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}
const influence = (x: number, y: number) => 1 - smooth((x * x + y * y - 36) / 540)
const unit = tile / 170

// Two-link inverse kinematics. Preserve the thigh/shin proportions and soften
// full extension for characters drawn with nearly straight knees.
function solve(leg: Leg, h: number, dx: number, dy: number, foot?: Foot) {
  const [hip, kx, ky, ax, ay, bend] = leg
  const fx = (foot?.x ?? 0) * unit,
    fy = -(foot?.lift ?? 0) * unit
  const tx = ax + fx - hip - dx,
    ty = ay + fy - h - dy
  const d = Math.hypot(tx, ty)
  const thigh = (kx - hip) ** 2 + (ky - h) ** 2
  const shin = (ax - kx) ** 2 + (ay - ky) ** 2
  const along = (thigh - shin + d * d) / (2 * d)
  const rest = Math.abs((kx - hip) * (ay - h) - (ky - h) * (ax - hip)) / Math.hypot(ax - hip, ay - h)
  const flex = Math.sqrt(16 + Math.max(0, thigh - along * along))
  const out = bend * (rest + clamp(flex - Math.hypot(rest, 4), -6, 9) * 0.68)
  const kneeX = hip + dx + (tx * along + ty * out) / d - kx
  const kneeY = h + dy + (ty * along - tx * out) / d - ky
  const roll = foot?.roll ?? 0
  return { kx, ky, ax, ay, fx, fy, kneeX, kneeY, sin: Math.sin(roll), cos: Math.cos(roll) - 1 }
}

function breatheInChair(skin: Skin, t: number) {
  const breath = Math.sin((t * 2 * Math.PI) / 4.2)
  for (const p of skin.joints) {
    const torso = smooth((143 - p.v) / 32) * smooth((p.u - 23 - 0.42 * (p.v - 85)) / 28)
    p.x = p.u + torso * breath * 0.2
    p.y = p.v - torso * breath * 0.65
  }
}

// Keep the head, guard and shoulders together. Fade the small chest movement
// out above the belt so breathing cannot flex the knees or twist the wrists.
function breatheAtRest(skin: Skin, rig: Rig, t: number, weight: number) {
  const phase = (t * 2 * Math.PI) / (rig.breath + 0.65)
  const dx = 0.14 * rig.shift * Math.sin(phase - 0.55)
  const dy = -0.95 * Math.sin(phase)
  for (const p of skin.joints) {
    const chest = smooth((rig.hip - p.v) / (rig.hip - rig.neck - 10))
    const x = p.u + dx * chest
    const y = p.v + dy * chest
    if (weight === 1) {
      p.x = x
      p.y = y
    } else {
      const blend = weight * smooth((Math.min(rig.front[4], rig.rear[4]) - 8 - p.v) / 32)
      p.x += blend * (x - p.x)
      p.y += blend * (y - p.y)
    }
  }
}

export function drawStance(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  id: string,
  pose: 'idle' | 'chair' | 'fedUp',
  size: number,
  seconds: number,
  player: number,
  step?: ReturnType<Footwork['sample']>,
) {
  const skin = skinFor(image, poses[pose], id)
  const t = seconds + player * 0.81
  if (pose === 'chair') {
    breatheInChair(skin, t)
    skin.paint(ctx, size)
    return
  }
  const rig = rigs[pose === 'fedUp' ? pose : id]
  // Blend only during the first and last few ticks of a step. Keep the
  // original contact positions while either shoe is away from neutral.
  const moving = step
    ? smooth(
        Math.max(
          Math.abs(step.lean) / 0.7,
          Math.abs(step.front.x) / 10,
          Math.abs(step.rear.x) / 10,
          step.front.lift / 6,
          step.rear.lift / 6,
        ),
      )
    : 0
  if (moving) drawStep(skin, rig, id, pose, t, step)
  if (moving < 1) breatheAtRest(skin, rig, t, 1 - moving)
  skin.paint(ctx, size)
}

function drawStep(
  skin: Skin,
  rig: Rig,
  id: string,
  pose: 'idle' | 'fedUp',
  t: number,
  step?: ReturnType<Footwork['sample']>,
) {
  const { hip, neck, hands, shift, guard } = rig
  const phase = (t * 2 * Math.PI) / rig.breath
  const breath = Math.sin(phase) + 0.13 * Math.sin(2 * phase - 0.5)
  const balance = Math.sin(phase * 1.55 + 0.8) + 0.22 * Math.sin(phase * 0.6)
  const lead = step?.lean ?? 0
  const drive = Math.abs(lead)
  const rise = ((step?.front.lift ?? 0) + (step?.rear.lift ?? 0)) / 7
  const swing = ((step?.front.lift ?? 0) - (step?.rear.lift ?? 0)) / 7
  const hipX = shift * balance * (0.62 - 0.37 * drive) + 1.2 * lead
  const hipY = 0.8 - 0.85 * breath + 0.6 * Math.sin(phase * 3.1) + 3.3 * drive - 2.5 * rise
  const chestX = hipX + shift * 0.56 * Math.sin(phase * 1.55 + 0.35) + 3.7 * lead - 1.6 * swing
  const chestY = hipY - 1.85 * breath
  const rear = solve(rig.rear, hip, hipX, hipY, step?.rear)
  const front = solve(rig.front, hip, hipX, hipY, step?.front)
  const split = (rig.rear[0] + rig.front[0]) / 2
  const fork = id === 'juan' ? (pose === 'fedUp' ? 160 : 164) : id === 'paco' ? 180 : hip + 12
  const beat = phase * 2.35 + 0.3
  const backHand = guard * Math.sin(beat)
  const leadHand = guard * Math.sin(beat - 1.25)

  for (const p of skin.joints) {
    const { u, v } = p
    if (v <= hip) {
      const spine = smooth((hip - v) / (hip - neck))
      const head = smooth((neck + 9 - v) / 18)
      p.x = u + hipX + (chestX - hipX) * spine + head * 0.65 * Math.sin(phase - 0.45)
      p.y = v + hipY + (chestY - hipY) * spine + head * 0.52 * Math.cos(phase)
      if (hands) {
        const left = influence(u - hands[0], v - hands[1])
        const right = influence(u - hands[2], v - hands[3])
        p.x += left * (0.54 * leadHand + swing) + right * (0.75 * backHand - 2 * swing)
        p.y += left * (backHand - 0.8 * breath) + right * (leadHand - breath - 1.4 * drive)
      }
      continue
    }
    const midKnee = (rear.kx + front.kx) / 2
    const midY = (rear.ky + front.ky) / 2
    const side =
      split +
      (midKnee - split) * smooth((v - hip) / (midY - hip)) +
      ((rear.ax + front.ax) / 2 - midKnee) * smooth((v - midY) / 40)
    const leg = (p.side && v > fork ? p.side === 2 : u < side) ? rear : front
    const { kx, ky, ax, ay, fx, fy, kneeX, kneeY, sin, cos } = leg
    const thigh = clamp((v - hip) / (ky - hip), 0, 1)
    const shin = clamp((v - ky) / (ay - ky), 0, 1)
    const shoe = smooth((v - ay + 7) / 8)
    const center = kx + (ax - kx) * shin
    const turn = ((hipX - kneeX) / (ky - hip)) * (1 - shin) + ((kneeX - fx) / (ay - ky)) * shin
    const legX = hipX + (kneeX - hipX) * thigh + (fx - kneeX) * shin
    const legY =
      hipY +
      (kneeY - hipY) * thigh +
      (fy - kneeY) * shin +
      turn * clamp(u - center, -12, 12) * thigh * (1 - shoe)
    // Keep the pelvis continuous across the inseam and the inventor's coat.
    const bind = smooth(Math.max(Math.abs(u - side) / 15, (v - fork) / 12))
    p.x = u + hipX + bind * (legX + (fx + cos * (u - ax) - sin * (v - ay) - legX) * shoe - hipX)
    p.y = v + hipY + bind * (legY + (fy + sin * (u - ax) + cos * (v - ay) - legY) * shoe - hipY)
  }
}
