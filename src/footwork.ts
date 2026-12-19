// Offsets are measured in arena units, in the fighter's local facing direction.
// The plant moves by -dx, cancelling the simulation's movement of the pelvis.
export type Foot = { x: number; lift: number; roll: number }
const planted = (): Foot => ({ x: 0, lift: 0, roll: 0 })
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (u: number) => u * u * (3 - 2 * u)
function between(a: Foot, b: Foot, t: number) {
  return { x: mix(a.x, b.x, t), lift: mix(a.lift, b.lift, t), roll: mix(a.roll, b.roll, t) }
}

export class Footwork {
  private feet = [planted(), planted()]
  private last = this.feet
  private swing = 1
  private direction = 0
  private distance = 0
  private length = 0
  private origin = planted()
  private lean = 0
  private lastLean = 0
  private settling = 0

  sample(t: number) {
    return {
      rear: between(this.last[0], this.feet[0], t),
      front: between(this.last[1], this.feet[1], t),
      lean: mix(this.lastLean, this.lean, t),
    }
  }

  reset() {
    this.last = this.feet = [planted(), planted()]
    this.direction = this.lean = this.lastLean = this.settling = 0
  }

  private start(side: number, half: number, spread: number) {
    this.swing = side
    this.origin = this.feet[side]
    this.distance = 0
    // First step is shorter. After that each foot passes through neutral mid-step.
    this.length = Math.max(
      0.01,
      half + this.direction * (this.feet[1 - side].x + (side ? spread : -spread)),
    )
  }

  update(dx: number, half = 10, spread = 0) {
    this.last = this.feet
    this.lastLean = this.lean
    const dir = Math.sign(dx)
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
      const arc = Math.sin(Math.PI * u)
      const reach = Math.min(1, this.length / (2 * half))
      const plant = this.feet[1 - this.swing]
      const target = dir * half + (this.swing ? spread : -spread)
      this.feet = this.feet.slice()
      this.feet[1 - this.swing] = { x: plant.x - delta * dir, lift: 0, roll: 0 }
      this.feet[this.swing] = {
        x:
          mix(this.origin.x, target, ease(u)) +
          dir * Math.min(this.length, Math.abs(target - this.origin.x)) * (ease(u) - u),
        lift: this.origin.lift * (1 - ease(u)) + (dir > 0 ? 7 : 5.5) * reach * arc * arc,
        roll: this.origin.roll * (1 - ease(u)) + dir * reach * 0.17 * Math.sin(2 * Math.PI * u) * arc,
      }
      if (this.distance >= this.length) {
        this.feet[this.swing] = { x: target, lift: 0, roll: 0 }
        this.start(1 - this.swing, half, spread)
      }
    }
  }
}
