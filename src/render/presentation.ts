import type { Match } from '../combat/combat.ts'
import { clamp, rules as R } from '../core/content.ts'

function track() {
  return { x: 0, y: 0, dx: 0, dy: 0 }
}

// Only the renderer owns these offsets. Replay, collisions and input prediction
// always use the corrected state immediately.
export class Presentation {
  readonly players = [track(), track()]

  reconcile(before: Match, after: Match, local: number) {
    for (const p of after.players) {
      const prior = before.players[p.id]
      const v = this.players[p.id]
      if (
        before.round !== after.round ||
        before.phase !== after.phase ||
        after.phase !== 'playing' ||
        Math.abs(prior.x - p.x) > 80
      ) {
        v.dx = v.dy = 0
        continue
      }
      const limit = p.id === local ? 12 : 32
      v.dx = clamp(v.dx + prior.x - p.x, -limit, limit)
      v.dy = clamp(v.dy + prior.y - p.y, -limit, limit)
    }
  }

  sample(m: Match, fraction: number, elapsedMs: number, debug: boolean) {
    const lag = m.freeze || debug ? 0 : 1 - fraction
    const reset = debug || m.phase !== 'playing' || !!m.finale
    const decay = reset ? 0 : Math.exp(-elapsedMs / 36)
    for (const p of m.players) {
      const v = this.players[p.id]
      v.dx = Math.abs(v.dx) < 0.02 ? 0 : v.dx * decay
      v.dy = Math.abs(v.dy) < 0.02 ? 0 : v.dy * decay
      v.x = p.x + (p.previousX - p.x) * lag + v.dx
      v.y = Math.min(R.ground, p.y + (p.previousY - p.y) * lag + v.dy)
    }
  }
}

// Landscape only. Keep the two fighters between the thumb controls. Pan at
// the walls and pull back only when both players need the extra space.
export class TouchCamera {
  private zoom = 1
  private pan = 0

  frame(a: number, b: number, half: number, width: number, elapsed: number, reduced: boolean) {
    const left = Math.min(a, b) - 320
    const right = Math.max(a, b) - 320
    const span = right - left
    const target = Math.min(reduced ? 1 : 1.07, (2 * half) / (span + 128))
    const blend = 1 - Math.exp(-elapsed / 90)
    // The soft margins absorb normal steps. The tighter bounds handle fast
    // dashes, net corrections and turning the phone with a player at a wall.
    const z = Math.min(this.zoom + (target - this.zoom) * blend, (2 * half) / (span + 84))
    this.zoom = z
    const room = Math.max(0, half - (span / 2 + 68) * z)
    const center = (-(left + right) * z) / 2
    const dest = clamp(0, center - room, center + room)
    const limit = Math.max(0, half - (span / 2 + 42) * z)
    const edge = Math.max(0, 640 * Math.max(1, z) - width / 2)
    const next = clamp(this.pan + (dest - this.pan) * blend, center - limit, center + limit)
    this.pan = clamp(next, -edge, edge)
    return { zoom: z, shift: this.pan }
  }
}

// A fixed-rate camera follows the desired transform, then the monitor samples
// between consecutive transforms. A new hit can change the target, never snap
// the current framing to the other side of the arena.
export class Camera {
  x = 0
  y = 0
  zoom = 0
  private lastX = 0
  private lastY = 0
  private lastZoom = 0

  follow(focus: number, zoom: number, kickX: number, kickY: number) {
    this.lastX = this.x
    this.lastY = this.y
    this.lastZoom = this.zoom
    const z = Math.min(0.24, zoom)
    const speed = z > this.zoom ? 0.46 : 0.32
    this.zoom += clamp((z - this.zoom) * speed, -0.014, 0.018)
    // Smooth displacement around the middle, so a change of zoom alone
    // doesn't move the centre. The crop always covers the entire canvas.
    const tx = (R.width / 2 - focus) * this.zoom + kickX
    const ty = (R.height / 2 - 217) * this.zoom + kickY
    this.x = clamp(this.x + clamp((tx - this.x) * 0.54, -4, 4), -320 * this.zoom, 320 * this.zoom)
    this.y = clamp(this.y + clamp((ty - this.y) * 0.54, -3, 3), -180 * this.zoom, 180 * this.zoom)
    if (this.zoom < 0.00001) this.zoom = this.x = this.y = 0
  }

  apply(c: Pick<CanvasRenderingContext2D, 'translate' | 'scale'>, fraction: number) {
    const z = this.lastZoom + fraction * (this.zoom - this.lastZoom)
    if (!z) return
    const x = this.lastX + fraction * (this.x - this.lastX)
    const y = this.lastY + fraction * (this.y - this.lastY)
    c.translate(x - (R.width * z) / 2, y - (R.height * z) / 2)
    c.scale(1 + z, 1 + z)
  }
}
