import { clamp, poses } from '../core/content.ts'
import { tile } from './sprites.ts'
import { Skin } from './skin.ts'
import type { Detail } from './skin.ts'
import { gaits, stepSpread } from './gaits.ts'
import type { Fighter } from '../combat/combat.ts'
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
export function skinFor(image: HTMLImageElement, index: number, id: string) {
  let atlas = skins.get(image)
  if (!atlas) skins.set(image, (atlas = new Map()))
  let skin = atlas.get(index)
  if (!skin) {
    const split =
      id !== 'juan' || (index !== poses.idle && index !== poses.fedUp)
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

// Turn the head around the neck and carry the shoulders with it. Dissipate
// the motion through the waist so both soles keep their original contact.
export function drawRecoil(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  size: number,
  fighter: Fighter,
  age: number,
) {
  const { direction, force, response } = fighter.reaction!
  const id = fighter.profile.rig
  const skin = skinFor(image, poses.hurt, id)
  const neck = rigs[id].neck
  const upper = response === 'upper'
  const impulse = (0.6 + force * 0.4) * (1 - smooth(age / 10))
  const snap = impulse * direction * fighter.face
  const angle = snap * (upper ? 0.16 : 0.12) * (1 + 0.3 * Math.sin(age * 0.8))
  const cos = Math.cos(angle) - 1,
    sin = Math.sin(angle)
  for (const p of skin.joints) {
    const head = smooth((neck + 18 - p.v) / 30)
    const spine = smooth((192 - p.v) / (180 - neck))
    const dx = p.u - 82,
      dy = p.v - neck
    p.x = p.u + snap * (6 * spine + 4 * head) + head * (dx * cos - dy * sin)
    p.y = p.v + impulse * (upper ? -6 : 3) * spine + head * (dx * sin + dy * cos)
  }
  skin.paint(ctx, size)
}

export function drawGuard(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  size: number,
  fighter: Fighter,
  age: number,
) {
  const { low, angry, profile } = fighter
  const pose = low ? (angry ? 'angryLow' : 'low') : angry ? 'angryGuard' : 'guard'
  const skin = skinFor(image, poses[pose], profile.rig)
  const neck = low ? 138 : rigs[profile.rig].neck
  const pressure = (0.65 + fighter.reaction!.force) * (1 - smooth(age / 9)) * Math.cos(age * 0.34)
  for (const p of skin.joints) {
    const torso = smooth((201 - p.v) / (191 - neck))
    const arms = smooth((p.u - 109) / 37) * smooth((neck + 62 - p.v) / 42)
    p.x = p.u - (3 * torso + 6 * arms) * pressure
    p.y = p.v + (3 * torso - 2 * arms) * pressure
  }
  skin.paint(ctx, size)
}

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
  const out = bend * (rest + clamp(flex - Math.hypot(rest, 4), -6, 9) * 0.52)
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
  load?: { bend: number; details: Detail[]; settle: number },
  health = 1,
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
          step.brake,
          step.run,
          Math.abs(step.front.x) / 10,
          Math.abs(step.rear.x) / 10,
          step.front.lift / 6,
          step.rear.lift / 6,
        ),
      )
    : 0
  if (step && moving) drawStep(skin, rig, id, pose, t, step)
  if (moving < 1) breatheAtRest(skin, rig, t, 1 - moving)
  if (health < 0.34 && moving < 1) {
    // Drop the guard on each exhale. Head and hands ride the chest as rigid units.
    const pant = (1 - moving) * clamp((0.34 - health) / 0.14, 0, 1)
    const breath = pant * (2.3 + 2 * Math.sin(seconds * 6.96 + player))
    for (const p of skin.joints) {
      const w = smooth((rig.hip - p.v) / (rig.hip - rig.neck))
      p.y += breath * w
      p.x += 1.1 * pant * w
    }
  }
  if (load) {
    const { bend, details, settle } = load
    // Load both knees together. Carry the torso rigidly and leave the soles
    // where the stance (or the next walking step) already put them.
    const ankle = Math.min(rig.front[4], rig.rear[4]) - 4
    const centre = (rig.front[0] + rig.rear[0]) / 2
    for (const p of skin.joints) {
      const weight = clamp((ankle - p.v) / (ankle - rig.hip), 0, 1)
      const knee = 4 * weight * (1 - weight)
      p.y += bend * weight
      p.x += bend * (0.18 * weight + 0.32 * knee * clamp((p.u - centre) / 22, -1, 1))
    }
    if (settle) skin.flutter(details, 0, settle)
  }
  skin.paint(ctx, size)
}

// The feet drive the beat, so slowing against an opponent or changing direction
// also slows the shoulders. Positive Y is down in the source artwork.
function carriage(id: string, step: ReturnType<Footwork['sample']>) {
  const gait = gaits[id]
  const { front, rear, lean, run, brake } = step
  const retreat = Math.max(0, -lean)
  const drive = Math.abs(lean)
  const spread = stepSpread(gait, gait.half * (1 - retreat * (1 - gait.retreat)), run)
  const travel = (front.x - rear.x - 2 * spread * drive) / (2 * gait.half)
  const lift = (front.lift + rear.lift) / (gait.lift + run * 3.5)
  const swing = (front.lift - rear.lift) / (gait.lift + run * 3.5)
  const stride = clamp(travel, -1, 1)
  const pump = stride * (1 - 0.45 * retreat)
  let sway = 0,
    dip = 0,
    nod = 0,
    tilt = 0,
    hands = 0,
    shoulder = 0
  switch (id) {
    case 'churumbel': // Bouncy boxer, leading with the rings.
      dip = 3 * drive - 4.7 * lift
      sway = 2.4 * swing
      hands = 3.7 * pump
      shoulder = -1.6 * swing
      break
    case 'aj': // Slightly hunched, one shoulder trailing on the return step.
      tilt = 4 * drive
      nod = 1.9 * swing + 1.4 * drive
      dip = 3.6 * drive - 2 * lift
      shoulder = 2.4 * swing
      hands = 1.3 * pump
      break
    case 'coca': // Loose, heel-dragging shuffle in flip-flops.
      sway = 3.4 * stride
      tilt = -3.2 * drive
      nod = 1.6 * swing
      dip = 1.4 * drive - 1.1 * lift
      shoulder = 2.2 * stride
      hands = 1.4 * swing
      break
    case 'seba': // Short gliding steps, eyes level, compact high guard.
      return {
        sway: 0.8 * swing + 0.5 * lean,
        dip: 2 * drive - 0.95 * lift + 1.5 * (brake + run),
        tilt: 0,
        nod: 0,
        hands: 0,
        shoulder: 0,
        guardY: 0,
      }
    case 'pilar': // Keep the tablet tucked in, mark the step with the raised finger.
      dip = 1.3 * drive - 2.4 * lift
      tilt = -2.6 * lean
      nod = -0.8 * drive
      shoulder = 0.85 * swing
      hands = 1.9 * pump
      break
    case 'lazaro': // Spring off the toes under the weight of the pack.
      tilt = 3.6 * lean
      dip = 2 * drive - 4.2 * lift
      nod = 1.5 * lift
      hands = 3.2 * pump
      shoulder = -2 * stride
      break
    case 'juan':
    case 'fedUp': {
      // Stomp, then let the weight settle over the planted leg.
      const angry = id === 'fedUp'
      sway = 2.8 * stride
      tilt = (angry ? 5 : 2) * lean
      dip = (angry ? 5 : 3.5) * drive - 3.8 * lift
      nod = (angry ? 2.5 : 1.7) * (drive - lift)
      shoulder = 1.3 * swing
      break
    }
    case 'emilio': // Head nod on the downbeat, shoulders on the offbeat.
      dip = 3.9 * drive - 5.2 * lift
      nod = 2.4 * stride
      sway = 2.2 * swing
      shoulder = 2.8 * swing
      hands = 2.6 * pump
      break
    case 'paco': // Uneven, forward-pitched steps. Protect the remote.
      dip = 3 * drive - 2.7 * lift + 1.3 * swing
      tilt = 4.2 * drive + 2.1 * stride
      sway = -1.9 * swing
      nod = 1.8 * swing
      hands = 2.3 * pump
      break
    case 'fede': // Football feint, counter-rotate the chest against the hips.
      dip = 2 * drive - 3.4 * lift
      sway = 3.3 * swing
      shoulder = -3 * stride
      tilt = -2 * drive - 2.6 * swing
      nod = -1.2 * drive
      hands = 3.6 * pump
      break
  }
  return {
    sway,
    nod,
    shoulder,
    dip: dip + 3.5 * brake + run * (3 - 1.5 * lift) + 1.2 * retreat,
    tilt: tilt + lean * (2.6 + run * 4.5) - sway * 0.5,
    hands: hands * 0.8 + 1.8 * run * pump,
    guardY: -2.6 * retreat - 0.6 * drive,
  }
}

function drawStep(
  skin: Skin,
  rig: Rig,
  id: string,
  pose: 'idle' | 'fedUp',
  t: number,
  step: ReturnType<Footwork['sample']>,
) {
  const { hip, neck, hands, shift, guard } = rig
  const phase = (t * 2 * Math.PI) / rig.breath
  const breath = Math.sin(phase) + 0.13 * Math.sin(2 * phase - 0.5)
  const balance = Math.sin(phase * 1.55 + 0.8) + 0.22 * Math.sin(phase * 0.6)
  const body = carriage(pose === 'fedUp' ? pose : id, step)
  const lead = step.lean
  const drive = Math.abs(lead)
  const transfer = (step.rear.lift - step.front.lift) * 0.24
  const hipX = shift * balance * (0.42 - 0.28 * drive) + 2.1 * lead + 0.6 * body.sway + transfer
  const hipY = 0.6 - 0.5 * breath + body.dip
  const chestX = hipX + shift * 0.32 * Math.sin(phase * 1.55 + 0.35) + body.tilt
  const chestY = hipY - 1.1 * breath
  const rear = solve(rig.rear, hip, hipX, hipY, step.rear)
  const front = solve(rig.front, hip, hipX, hipY, step.front)
  const split = (rig.rear[0] + rig.front[0]) / 2
  const fork = id === 'juan' ? (pose === 'fedUp' ? 160 : 164) : id === 'paco' ? 180 : hip + 12
  const beat = phase * 2.35 + 0.3
  const backHand = guard * Math.sin(beat)
  const leadHand = guard * Math.sin(beat - 1.25)
  const jacket = id === 'seba' ? 0.048 * lead + 0.012 * transfer : 0
  const sinJacket = Math.sin(jacket),
    cosJacket = Math.cos(jacket)

  for (const p of skin.joints) {
    const { u, v } = p
    // Seba's wide sleeves overlap his belt. Carry the entire jacket as one piece.
    if (id === 'seba' && v <= hip) {
      p.x = split + hipX + cosJacket * (u - split) - sinJacket * (v - hip)
      p.y = hip + hipY + sinJacket * (u - split) + cosJacket * (v - hip)
      continue
    }
    if (v <= hip) {
      const spine = smooth((hip - v) / (hip - neck))
      const head = smooth((neck + 9 - v) / 18)
      p.x = u + hipX + (chestX - hipX) * spine + head * 0.65 * Math.sin(phase - 0.45)
      const roll = clamp((u - 119) / 36, -1, 1) * spine * (1 - head)
      p.y =
        v +
        hipY +
        (chestY - hipY) * spine +
        head * (0.52 * Math.cos(phase) + body.nod) +
        roll * body.shoulder
      if (hands) {
        const left = influence(u - hands[0], v - hands[1]) * (id === 'pilar' ? 0.12 : 1)
        const right = influence(u - hands[2], v - hands[3]) * (id === 'paco' ? 0.15 : 1)
        p.x += left * (0.46 * leadHand + body.hands) + right * (0.52 * backHand - body.hands)
        p.y += left * (0.7 * backHand + body.guardY) + right * (0.7 * leadHand + body.guardY)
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
    const turn = clamp(
      ((hipX - kneeX) / (ky - hip)) * (1 - shin) + ((kneeX - fx) / (ay - ky)) * shin,
      -0.3,
      0.3,
    )
    const legX = hipX + (kneeX - hipX) * thigh + (fx - kneeX) * shin
    const legY =
      hipY +
      (kneeY - hipY) * thigh +
      (fy - kneeY) * shin +
      turn * clamp(u - center, -12, 12) * thigh * (1 - shoe) * (id === 'seba' ? 0.4 : 0.8)
    // Keep the pelvis continuous across the inseam and the inventor's coat.
    const bind =
      smooth(Math.max(Math.abs(u - side) / 15, (v - fork) / 12)) *
      (id === 'seba' ? smooth((v - hip - 6) / 18) : 1)
    p.x = u + hipX + bind * (legX + (fx + cos * (u - ax) - sin * (v - ay) - legX) * shoe - hipX)
    p.y = v + hipY + bind * (legY + (fy + sin * (u - ax) + cos * (v - ay) - legY) * shoe - hipY)
  }
}
