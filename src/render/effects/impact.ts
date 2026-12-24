import { drawCel } from '../../animation/sprites.ts'
import { Camera } from '../presentation.ts'
import type { Fighter, Match } from '../../combat/combat.ts'
import { clamp, palette, poses, rules as R } from '../../core/content.ts'
import type { Pose } from '../../core/content.ts'

type Pen = CanvasRenderingContext2D
type Echo = { atlas: string; index: number; x: number; y: number; face: number; life: number }
type Burst = {
  x: number
  y: number
  face: number
  force: number
  guard: boolean
  counter: boolean
  angle: number
  duration: number
  life: number
  arc?: 'upper' | 'heavy'
}

// All offsets are in local space, with the origin between the feet.
export function weight(c: Pen, p: Fighter, pose: Pose, fraction: number) {
  const a = p.action
  if (pose === 'ko' || pose === 'victory') return
  if (!a || a.key === 'super' || a.key === 'taunt') return
  if (a.kickback) {
    const elapsed = a.age - a.kickback.at + fraction
    const recoil = a.kickback.strength * Math.max(0, 1 - elapsed / 7) ** 2
    c.translate(-3.4 * recoil, 0)
  }
}

function ageEffects(items: { life: number }[]) {
  let alive = 0
  for (const item of items) if (--item.life > 0) items[alive++] = item
  items.length = alive
}
export class ImpactFX {
  readonly camera = new Camera()
  private ghosts: Echo[] = []
  private sparks: Burst[] = []
  private zoom = 0
  private shake = 0
  private impulseAge = 0
  private axisX = 0
  private axisY = 0
  private focus = 320
  tick(m: Match, poseOf: (p: Fighter, m: Match) => Pose, shake: boolean, cinematic = true) {
    this.update(m, poseOf)
    this.track(m, shake, cinematic)
  }
  private update(m: Match, poseOf: (p: Fighter, m: Match) => Pose) {
    this.zoom *= 0.84
    this.shake *= 0.8
    this.impulseAge++
    ageEffects(this.ghosts)
    ageEffects(this.sparks)
    if (m.phase === 'intro' || (m.finale && m.finale.age > 0)) return
    if (m.phase === 'playing' && !m.freeze && m.tick % 2 === 0)
      for (const p of m.players) {
        const a = p.action
        const f = a ? a.age - p.moves[a.key].start : 0
        if (p.profile.sprites || !a || a.key !== 'ram' || f < 0 || f > p.moves[a.key].active) continue
        this.ghosts.push({
          atlas: palette(m.fighters, p.id),
          index: poses[poseOf(p, m)],
          x: p.x,
          y: p.y,
          face: p.face,
          life: 6,
        })
      }
    for (const e of m.events) {
      if (e.kind === 'land' && e.attack) {
        const weight = e.force ?? 1
        if (this.shake < 2.7 * weight) {
          this.shake = 2.7 * weight
          this.axisX = 0
          this.axisY = 1
          this.impulseAge = 0
          this.focus = e.x
        }
        continue
      }
      if (
        e.kind === 'wall' ||
        e.kind === 'break' ||
        e.kind === 'cancel' ||
        e.kind === 'shatter' ||
        e.kind === 'tech' ||
        e.kind === 'collide'
      ) {
        const small = e.kind === 'cancel' || e.kind === 'collide'
        const face = e.kind === 'wall' ? (e.x > 320 ? -1 : 1) : m.players[e.player].face
        const duration = small ? 8 : 15
        this.sparks.push({
          x: e.x,
          y: e.y,
          face,
          force: small ? 0.55 : 1.28,
          guard: e.kind !== 'wall' && e.kind !== 'shatter',
          life: duration,
          duration,
          angle: 0,
          counter: false,
        })
        if (!small) {
          this.axisX = face
          this.axisY = 0
          this.focus = e.x
          this.shake = 3.1
          this.impulseAge = 0
        }
        continue
      }
      if (e.kind !== 'hit' && e.kind !== 'block') continue
      const guard = e.kind === 'block',
        force = e.force ?? 0.5
      const face = e.direction ?? m.players[1 - e.player].face
      const angle = e.low ? 0.34 : e.attack === 'upper' ? -1.32 : e.attack === 'heavy' ? -0.42 : -0.1
      const strength = force ** 1.5 * (guard ? 2.4 : 4.5)
      const impulse =
        e.attack !== 'super' || m.fighters[1 - e.player].ultimate.cues[e.kind].includes('cameraShake')
      if (impulse && strength >= this.shake) {
        this.shake = strength
        this.impulseAge = 0
        this.axisX = face * Math.cos(angle)
        this.axisY = Math.sin(angle)
        this.focus = e.x
      }
      this.zoom = Math.max(this.zoom, force * force * (guard ? 0.018 : 0.048))
      const arc =
        !guard && !e.low && (e.attack === 'upper' || e.attack === 'heavy') ? e.attack : undefined
      const duration = Math.round(6 + force * 6)
      this.sparks.push({
        x: e.x,
        y: e.y,
        face,
        force,
        guard,
        life: duration,
        duration,
        arc,
        angle,
        counter: !!e.counter,
      })
    }
  }
  private track(m: Match, shake: boolean, cinematic: boolean) {
    const [a, b] = m.players
    const superMove = a.action?.key === 'super' ? a : b.action?.key === 'super' ? b : undefined
    let zoom = shake ? this.zoom : 0
    let x = this.focus
    if (cinematic && m.phase === 'playing' && m.mode !== 'training' && m.clock <= 10 * R.hz) {
      const tension = clamp((10 * R.hz - m.clock) / (7 * R.hz), 0, 1)
      const space = clamp((485 - Math.abs(a.x - b.x)) / 230, 0, 1)
      zoom += 0.105 * tension * tension * (3 - 2 * tension) * space
      x = (a.x + b.x) / 2
    }
    if (cinematic && m.slow) {
      zoom += 0.065 * Math.min(1, m.slow / 7)
      x = (a.x + b.x) / 2
    }
    if (superMove && cinematic) {
      const action = superMove.action!
      const move = superMove.moves.super
      const range = Math.abs(b.x - a.x)
      const t = action.age ? R.freezeSuper + action.age : R.freezeSuper - m.freeze
      const amount = clamp(Math.min(t / 16, (move.start + move.active + 14 - action.age) / 16), 0, 1)
      zoom += amount * clamp((460 - range) / 200, 0, 1) * 0.118
      x = (a.x + b.x) / 2
    }
    if (m.phase === 'outro' && (!a.hp || !b.hp) && !m.finale) {
      zoom += 0.18 * clamp(Math.min(m.age / 9, (51 - m.age) / 20), 0, 1)
      x = (a.x + b.x) / 2
    }
    const jitter = shake ? this.shake : 0
    const kick = jitter * Math.cos(this.impulseAge * 1.75)
    this.camera.follow(x, zoom + jitter * 0.006, kick * this.axisX, kick * this.axisY)
  }
  trails(c: Pen, art: Record<string, HTMLImageElement>, fraction: number) {
    for (const g of this.ghosts) {
      c.save()
      c.globalAlpha = 0.037 * (g.life - fraction)
      c.translate(g.x, g.y)
      c.scale(g.face, 1)
      drawCel(c, art[g.atlas], g.index, -85, -170, 170)
      c.restore()
    }
  }
  draw(c: Pen, flashes: boolean, fraction: number) {
    for (const s of this.sparks) {
      c.save()
      c.translate(s.x, s.y)
      c.scale(s.face, 1)
      const t = 1 - (s.life - fraction) / s.duration,
        r = 10 + s.force * 26
      c.globalAlpha = 1 - t * t
      if (s.arc) {
        // A tapered trail traces the striking limb, then retracts into the impact.
        const upper = s.arc === 'upper',
          endX = upper ? -20 : 12,
          endY = upper ? -45 : -9
        c.save()
        c.globalAlpha = (1 - t) ** 2
        for (let i = 0; i < 2; i++) {
          c.beginPath()
          c.moveTo(-47 + t * 33, 65 * (1 - t))
          c.quadraticCurveTo(upper ? 34 : 1, upper ? -5 : 52, endX, endY)
          c.quadraticCurveTo(upper ? 13 : -21, upper ? 0 : 49, -47 + t * 33, 65 * (1 - t))
          c.fillStyle = i ? '#fff9d8' : '#ffb22eda'
          c.fill()
          c.translate(5, 4)
          c.scale(0.9, 0.92)
        }
        c.restore()
      }
      if (s.guard) {
        c.beginPath()
        c.ellipse(4, 0, 14 + t * 13, 28 + t * 14, 0, Math.PI * 0.52, Math.PI * 1.48)
        c.strokeStyle = '#52f7ff'
        c.lineWidth = 5 * (1 - t)
        c.stroke()
        c.strokeStyle = '#fff'
        c.lineWidth = 2 * (1 - t)
        c.stroke()
      } else {
        c.rotate(s.angle)
        if (s.force > 0.85 && t < 0.64) {
          c.strokeStyle = s.counter ? '#ff6160' : '#ffe5a0'
          c.lineWidth = 3.5 * (1 - t / 0.64)
          c.beginPath()
          c.ellipse(r * t * 0.42, 0, r * (0.3 + t), r * (0.35 + t * 1.45), 0, -2.6, 2.6)
          c.stroke()
        }
        const rays = s.force < 0.55 ? 7 : 11
        for (let j = 0; j < rays; j++) {
          const angle = (2 * Math.PI * j) / rays
          c.save()
          c.rotate(angle)
          const end = r * (j % 3 ? 0.76 : 1.1) * (0.8 + t) * (1 + 0.45 * Math.cos(angle))
          c.beginPath()
          c.moveTo(t * end, -4 * (1 - t))
          c.lineTo(end, 0)
          c.lineTo(t * end, 4 * (1 - t))
          c.fillStyle = j % 2 ? (s.counter ? '#ff353e' : '#ff8b20') : '#ffed56'
          c.fill()
          c.restore()
        }
        if (flashes && t < 0.45) {
          c.fillStyle = '#fffbe7'
          c.beginPath()
          for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8,
              length = r * (0.45 - t) * (k % 2 ? 0.54 : 1.28)
            c.lineTo(Math.cos(a) * length, Math.sin(a) * length)
          }
          c.fill()
        }
      }
      c.restore()
    }
  }
}
