import { clamp, rules as R } from './content.ts'

// Accumulate fractions of a simulation tick. Small clock rounding errors at
// exact frame boundaries must not delay a whole tick (e.g. at 120 Hz).
export class FixedClock {
  fraction = 0
  advance(elapsedMs: number) {
    const total = this.fraction + (clamp(elapsedMs, 0, 100) * R.hz) / 1000
    const steps = Math.floor(total + 1e-9)
    this.fraction = Math.max(0, total - steps)
    return steps
  }
}

// Separate wall-clock frame pacing from the CPU cost of drawing the scene.
// The fastest steady intervals reveal the display cadence even after a hitch.
export class FrameMeter {
  private intervals = new Float64Array(256)
  private costs = new Float64Array(256)
  private sorted = new Float64Array(256)
  private last = -1
  private count = 0
  private start = 0
  private period = 0
  fps = 0
  average = 0
  p95 = 0
  worst = 0
  hitches = 0
  longest = 0

  reset() {
    this.last = -1
    this.count = this.period = this.hitches = this.longest = 0
    this.fps = this.average = this.p95 = this.worst = 0
  }

  sample(now: number, renderMs: number) {
    this.worst = Math.max(this.worst, renderMs)
    const interval = this.last < 0 ? 0 : now - this.last
    this.last = now
    if (!this.count) this.start = now
    if (interval <= 0) return false
    this.intervals[this.count] = interval
    this.costs[this.count++] = renderMs
    if (now - this.start < 500 && this.count < this.costs.length) return false
    const n = this.count
    const sorted = this.sorted.subarray(0, n)
    sorted.set(this.intervals.subarray(0, n))
    sorted.sort()
    const typical = sorted[Math.floor(n * 0.2)]
    if (n >= 6) this.period = typical
    let sum = 0,
      total = 0
    for (let i = 0; i < n; i++) {
      const ms = this.intervals[i]
      if (this.period && ms > this.period * 1.65) this.hitches++
      this.longest = Math.max(this.longest, ms)
      sum += ms
      total += this.costs[i]
      sorted[i] = this.costs[i]
    }
    sorted.sort()
    this.fps = Math.round((1000 * n) / sum)
    this.average = total / n
    this.p95 = sorted[Math.ceil(n * 0.95) - 1]
    this.count = 0
    return true
  }
  label() {
    return (
      this.fps +
      ' FPS  ·  SIM ' +
      R.hz +
      ' Hz     RENDER ' +
      this.average.toFixed(2) +
      ' ms  ·  P95 ' +
      this.p95.toFixed(2) +
      ' ms  ·  PICO ' +
      this.worst.toFixed(1) +
      ' ms\nTIRONES ' +
      this.hitches +
      '  ·  INTERVALO MÁX. ' +
      this.longest.toFixed(1) +
      ' ms'
    )
  }
}
