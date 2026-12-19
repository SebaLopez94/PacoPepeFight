import { drawCel } from './sprites.ts'
import type { Fighter, Match } from './combat.ts'
import { clamp, palette, poses, rules as R } from './content.ts'
import type { Pose } from './content.ts'

type Pen = CanvasRenderingContext2D
type Echo = { atlas: string; index: number; x: number; y: number; face: number; life: number }
type Burst = {
  x: number
  y: number
  face: number
  force: number
  guard: boolean
  life: number
  arc?: 'upper' | 'heavy'
}

// All offsets are in local space, with the origin between the feet.
export function weight(c: Pen, p: Fighter, m: Match, pose: Pose, fraction: number) {
  const a = p.action
  if (pose === 'ko' || pose === 'victory') return
  if (p.reaction && p.stun) {
    const r = p.reaction
    const age = m.phase === 'outro' ? m.age * 0.45 : r.duration - p.stun + fraction
    const hit = Math.max(0, 1 - age / Math.min(16, r.duration)) ** 2 * r.force
    const launch = r.key === 'upper' || r.key === 'grab' || r.key === 'heavy'
    const bend = r.low ? -0.12 : r.key === 'punch' ? 0.13 : 0.075
    c.translate(-hit * 4, 0)
    if (launch && p.height) {
      c.translate(0, -65)
      c.rotate(-(r.key === 'grab' ? 0.48 : 0.23) * Math.sin(Math.PI * clamp(p.height / 26, 0, 1)))
      c.translate(0, 65)
    }
    c.transform(
      1 + 0.045 * hit,
      0,
      bend * hit,
      1 - (r.low ? 0.14 : r.key === 'upper' ? -0.06 : 0.055) * hit,
      0,
      0,
    )
    return
  }
  if (p.guard) {
    const recoil = p.guard / 9
    c.transform(1 + 0.04 * recoil, 0, 0.052 * recoil, 1 - 0.085 * recoil, 0, 0)
    return
  }
  if (!a || a.key === 'super' || a.key === 'taunt') return
  const move = p.moves[a.key],
    frame = a.age + fraction - move.start
  const strength = clamp(move.power / 125, 0.36, 1.1)
  const wind = Math.sin(Math.PI * clamp((a.age + fraction) / move.start, 0, 1)) * strength
  const drive = frame < 0 ? 0 : Math.min(1, Math.max(0, 1 - (frame - move.active) / 8)) * strength
  const rising = a.key === 'upper'
  const lean = wind * 0.039 - drive * (rising ? 0.005 : 0.028)
  c.transform(
    1 + wind * 0.041 + drive * 0.023,
    0,
    lean,
    1 - wind * (rising ? 0.09 : 0.055) + drive * (rising ? 0.045 : 0.009),
    0,
    0,
  )
}

function ageEffects(items: { life: number }[]) {
  let alive = 0
  for (const item of items) if (--item.life > 0) items[alive++] = item
  items.length = alive
}
export class ImpactFX {
  private ghosts: Echo[] = []
  private sparks: Burst[] = []
  private zoom = 0
  private shake = 0
  private focus = 320
  tick(m: Match, poseOf: (p: Fighter, m: Match) => Pose) {
    this.zoom *= 0.84
    this.shake *= 0.8
    ageEffects(this.ghosts)
    ageEffects(this.sparks)
    if (m.phase === 'intro' || m.finale) return
    if (m.phase === 'playing' && !m.freeze && m.tick % 2 === 0)
      for (const p of m.players) {
        const a = p.action
        const f = a ? a.age - p.moves[a.key].start : 0
        if (
          !p.dash &&
          (!a ||
            !['ram', 'upper', 'punch', 'heavy', 'kick'].includes(a.key) ||
            f < -2 ||
            f > p.moves[a.key].active)
        )
          continue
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
      if (e.kind !== 'hit' && e.kind !== 'block') continue
      const guard = e.kind === 'block',
        force = e.force ?? 0.5
      const face = m.players[1 - e.player].face
      this.shake = Math.max(this.shake, force * 5.2)
      this.zoom = Math.max(this.zoom, force * force * 0.046)
      this.focus = e.x
      const arc = !guard && (e.attack === 'upper' || e.attack === 'heavy') ? e.attack : undefined
      // A slap connects with the cheek as the victim reels back.
      const palm = !guard && m.fighters[1 - e.player].ability === 'patience'
      this.sparks.push({ x: e.x + face * (palm ? 9 : -17), y: e.y, face, force, guard, life: 12, arc })
    }
  }
  camera(c: Pen, m: Match, fraction: number, shake: boolean) {
    const superMove = m.players.find((p) => p.action?.key === 'super')
    let zoom = shake ? this.zoom : 0
    let x = this.focus
    if (superMove) {
      const range = Math.abs(m.players[1].x - m.players[0].x)
      const a = superMove.action!,
        move = superMove.moves.super
      const t = a.age ? R.freezeSuper + a.age + fraction : R.freezeSuper - m.freeze
      const amount = clamp(Math.min(t / 16, (move.start + move.active + 14 - a.age) / 16), 0, 1)
      zoom += amount * clamp((460 - range) / 200, 0, 1) * 0.118
      x = (m.players[0].x + m.players[1].x) / 2
    }
    if (m.phase === 'outro' && m.players.some((p) => !p.hp) && !m.finale) {
      zoom += 0.18 * clamp(Math.min((m.age + fraction) / 9, (51 - m.age) / 20), 0, 1)
      x = (m.players[0].x + m.players[1].x) / 2
    }
    const jitter = shake ? this.shake : 0
    const t = m.tick + m.age - m.freeze + fraction
    const s = 1 + zoom + jitter * 0.006
    c.translate(
      clamp(-x * zoom - jitter * 1.9 + jitter * Math.cos(t * 2.7), 640 * (1 - s), 0),
      clamp(-217 * zoom - jitter + jitter * Math.sin(t * 2.1), 360 * (1 - s), 0),
    )
    c.scale(s, s)
  }
  trails(c: Pen, art: Record<string, HTMLImageElement>) {
    for (const g of this.ghosts) {
      c.save()
      c.globalAlpha = 0.037 * g.life
      c.translate(g.x, g.y)
      c.scale(g.face, 1)
      drawCel(c, art[g.atlas], g.index, -85, -170, 170)
      c.restore()
    }
  }
  draw(c: Pen, flashes: boolean) {
    for (const s of this.sparks) {
      c.save()
      c.translate(s.x, s.y)
      c.scale(s.face, 1)
      const t = 1 - s.life / 12,
        r = 16 + s.force * 26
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
        for (let j = 0; j < 11; j++) {
          c.rotate((2 * Math.PI) / 11)
          const end = r * (0.7 + 0.3 * (j % 3)) * (0.75 + t)
          c.beginPath()
          c.moveTo(t * r, -5 * (1 - t))
          c.lineTo(end, 0)
          c.lineTo(t * r, 5 * (1 - t))
          c.fillStyle = j % 2 ? '#ff8b20' : '#ffed56'
          c.fill()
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
