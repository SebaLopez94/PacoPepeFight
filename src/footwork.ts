import type { Gait } from './gaits.ts'
import { stepSpread } from './gaits.ts'

// Offsets are measured in arena units, in the fighter's local facing direction.
// The plant moves by -dx, cancelling the simulation's movement of the pelvis.
export type Foot = { x: number; lift: number; roll: number }
const planted = (): Foot => ({ x: 0, lift: 0, roll: 0 })
// travel() copies the array before replacing either foot.
const rest = [planted(), planted()]
export function stepSample() {
  return { rear: planted(), front: planted(), lean: 0, run: 0, brake: 0 }
}
const mix = (a: number, b: number, t: number) => (t === 1 ? b : a + (b - a) * t)
const ease = (u: number) => u * u * (3 - 2 * u)
function between(a: Foot, b: Foot, t: number, out = planted()) {
  out.x = mix(a.x, b.x, t)
  out.lift = mix(a.lift, b.lift, t)
  out.roll = mix(a.roll, b.roll, t)
  return out
}

export class Footwork {
  private feet = [planted(), planted()]
  private last = this.feet
  private contact?: { feet: Foot[]; at: number }
  private swing = 1
  private direction = 0
  private distance = 0
  private length = 0
  private origin = planted()
  private lean = 0
  private lastLean = 0
  private run = 0
  private lastRun = 0
  private brake = 0
  private lastBrake = 0
  private target = 0
  private settling = 0

  sample(t: number, out = stepSample()) {
    // Interpolate on either side of the transfer, never directly from one
    // airborne foot to the other. The support stays fixed even at 144 Hz.
    let from = this.last,
      to = this.feet,
      u = t
    if (this.contact) {
      const { at, feet } = this.contact
      if (t < at) {
        to = feet
        u = t / at
      } else {
        from = feet
        u = (t - at) / (1 - at)
      }
    }
    between(from[0], to[0], u, out.rear)
    between(from[1], to[1], u, out.front)
    out.lean = mix(this.lastLean, this.lean, t)
    out.run = mix(this.lastRun, this.run, t)
    out.brake = mix(this.lastBrake, this.brake, t)
    return out
  }

  reset() {
    this.last = this.feet = rest
    this.contact = undefined
    this.direction = this.lean = this.lastLean = this.settling = 0
    this.run = this.lastRun = this.brake = this.lastBrake = 0
  }

  private start(side: number, half: number, spread: number) {
    this.swing = side
    this.origin = this.feet[side]
    this.distance = 0
    // Lock the landing point until contact, including when a dash ends mid-step.
    this.target = this.direction * half + (side ? spread : -spread)
    // First step is shorter. After that each foot passes through neutral mid-step.
    this.length = Math.max(
      0.01,
      half + this.direction * (this.feet[1 - side].x + (side ? spread : -spread)),
    )
  }

  travel(dx: number, gait: Gait, dash: boolean) {
    const half = dash ? gait.sprint : gait.half * (dx < 0 ? gait.retreat : 1)
    this.update(dx, half, stepSpread(gait, half, Number(dash)), gait, dash)
  }

  update(dx: number, half = 10, spread = 0, gait?: Gait, dash = false) {
    this.contact = undefined
    this.last = this.feet
    this.lastLean = this.lean
    this.lastRun = this.run
    this.lastBrake = this.brake
    const dir = Math.sign(dx)
    this.run = dash && dir ? Math.min(1, this.run + 0.36) : Math.max(0, this.run - 0.22)
    const stopping = this.direction && this.direction !== dir && !this.settling
    this.brake = stopping
      ? Math.abs(this.lean) * (0.65 + this.lastRun * 0.35)
      : Math.max(0, this.brake - 0.18)
    this.lean += (dir - this.lean) * (dir ? 0.26 : 0.32)
    if (Math.abs(this.lean) < 0.01) this.lean = 0
    if (!dir) {
      // Set the raised foot down first, then bring the trailing foot under the hips.
      if (!this.direction) return
      if (!this.settling) this.origin = this.feet[this.swing]
      const u = ++this.settling / 4
      this.feet = this.feet.slice()
      const foot = between(this.origin, planted(), ease(u))
      if (u < 1) foot.lift += Math.min(2, Math.abs(this.origin.x) * 0.25) * Math.sin(Math.PI * u)
      this.feet[this.swing] = foot
      if (this.settling === 4) {
        this.start(1 - this.swing, half, spread)
        if (!this.origin.x) this.direction = 0
        this.settling = 0
      }
      return
    }
    if (this.direction !== dir || this.settling) {
      const inAir = this.feet[this.swing].lift > 0
      this.direction = dir
      this.settling = 0
      this.start(inAir ? this.swing : dir > 0 ? 1 : 0, half, spread)
      // On reversal a foot can already be at its new landing point.
      // Transfer support to it instead of forcing a full step in one tick.
      if (this.length < half * 0.4 && this.origin.lift < 1) this.start(1 - this.swing, half, spread)
    }
    let travel = Math.abs(dx)
    while (travel > 0) {
      const delta = Math.min(travel, this.length - this.distance)
      this.distance += delta
      travel -= delta
      const u = this.distance / this.length
      const leading = this.swing === (dir > 0 ? 1 : 0)
      // Push off the trailing toe first. The leading heel reaches the
      // ground later, with a flatter, more cautious step on the retreat.
      const phase = gait ? u + (leading ? -0.32 : 0.44) * u * (1 - u) : u
      const arc = Math.sin(Math.PI * phase)
      const reach = Math.min(1, this.length / (2 * half))
      const plant = this.feet[1 - this.swing]
      const target = this.target
      const bias = (gait?.bias ?? 0) * (this.swing ? 1 : -1)
      const lift =
        (gait?.lift ?? 7) * (1 + bias) * (dir > 0 ? 1 : 0.78) * (leading ? 1 : 1.16) + 3.5 * this.run
      this.feet = this.feet.slice()
      this.feet[1 - this.swing] = { x: plant.x - delta * dir, lift: 0, roll: 0 }
      this.feet[this.swing] = {
        x:
          mix(this.origin.x, target, ease(phase)) +
          dir * Math.min(this.length, Math.abs(target - this.origin.x)) * (ease(phase) - u) * 0.55,
        lift: this.origin.lift * (1 - ease(u)) + lift * reach * arc * (0.45 + 0.55 * arc),
        roll:
          this.origin.roll * (1 - ease(u)) +
          dir * reach * (gait?.roll ?? 0.17) * Math.sin(2 * Math.PI * phase) * arc,
      }
      if (this.distance >= this.length) {
        this.feet[this.swing] = { x: target, lift: 0, roll: 0 }
        if (travel > 1e-8) this.contact = { feet: this.feet, at: 1 - travel / Math.abs(dx) }
        this.start(1 - this.swing, half, spread)
      }
    }
  }
}
