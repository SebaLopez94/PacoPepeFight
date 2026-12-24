import type { Fighter, Match } from '../combat/combat.ts'
import type { Art } from '../render/canvas-painter.ts'
import { paintCue } from './effects.ts'
import { drawObjects, stageMoment, stageSpace } from './choreography.ts'

type Pen = CanvasRenderingContext2D
type Pulse = {
  owner: number
  on: 'hit' | 'block' | 'interrupted'
  x: number
  y: number
  age: number
  face: number
}

// Continuous poses follow corrected simulation state. One-shot bursts are
// fed exclusively from the same confirmed event stream as sound and rumble.
export class UltimateDirector {
  private pool: Pulse[] = Array.from({ length: 8 }, () => ({
    owner: 0,
    on: 'hit',
    x: 0,
    y: 0,
    age: 16,
    face: 1,
  }))
  private next = 0
  reset() {
    for (const pulse of this.pool) pulse.age = 16
  }
  private emit(p: Fighter, on: Pulse['on'], x: number, y: number, face = p.face) {
    const slot = this.pool[this.next]
    this.next = (this.next + 1) % this.pool.length
    slot.owner = p.id
    slot.on = on
    slot.x = x
    slot.y = y
    slot.age = 0
    slot.face = face
  }
  tick(m: Match) {
    for (const pulse of this.pool) if (pulse.age < 16) pulse.age++
    for (const e of m.events) {
      if (e.kind !== 'hit' && e.kind !== 'block') continue
      if (e.interrupted) this.emit(m.players[e.player], 'interrupted', e.x, e.y)
      if (e.attack === 'super' && !m.clash)
        this.emit(m.players[1 - e.player], e.kind, e.x, e.y, e.direction)
    }
  }
  contacts(c: Pen, art: Art, m: Match, fraction: number, flash: boolean) {
    for (const pulse of this.pool) {
      if (pulse.age >= 16) continue
      c.save()
      const t = pulse.age + fraction
      c.globalAlpha *= Math.max(0, 1 - t / 16)
      const p = m.players[pulse.owner]
      const actions = p.profile.ultimate.choreography?.[pulse.on]
      const space = actions && stageSpace(m, p, pulse.x, pulse.y, pulse.face)
      if (space) drawObjects(c, art, actions, t, space, 'back', false)
      paintCue(c, art, m, p, pulse.on, pulse.x, pulse.y, t, flash, pulse.face)
      if (space) drawObjects(c, art, actions, t, space, 'front', false)
      c.restore()
    }
  }
  objects(c: Pen, art: Art, m: Match, fraction: number, reduced: boolean, layer: 'back' | 'front') {
    if (m.clash || m.finale) return
    for (const p of m.players) {
      const moment = stageMoment(p, m.freeze ? 0 : fraction)
      if (!moment) continue
      const box = p.hitbox
      const x = p.action?.targetX ?? (box ? box.x + box.w / 2 : p.x)
      const y = box ? box.y + box.h / 2 : p.y - 85
      drawObjects(c, art, moment.actions, moment.t, stageSpace(m, p, x, y), layer, reduced)
    }
  }
  stage(c: Pen, art: Art, m: Match, fraction: number, flash: boolean, reduced: boolean) {
    if (m.clash || m.finale) return
    for (const p of m.players) {
      const a = p.action
      if (a?.key !== 'super') continue
      const move = p.moves.super,
        plan = p.profile.ultimate
      const age = a.age + (m.freeze ? 0 : fraction),
        frame = age - move.start
      const active = frame >= 0 && frame < move.active
      const recovery = frame - move.active
      const on = frame < 0 ? 'charge' : active ? 'attack' : a.lastHit < 0 ? 'miss' : 'recovery'
      const time = frame < 0 ? age : active ? frame : recovery
      const box = p.hitbox
      const x = a.targetX ?? (box ? box.x + box.w / 2 : p.x + p.face * 26)
      const y = box ? box.y + box.h / 2 : p.y - 92
      c.save()
      c.globalAlpha *= on === 'charge' ? 0.78 : active ? 0.68 : Math.max(0, 1 - recovery / 15) * 0.6
      if (a.targetX !== undefined) {
        c.strokeStyle = plan.palette.primary
        c.lineWidth = 3
        c.beginPath()
        c.ellipse(x, p.y - 2, plan.kind === 'orbital' ? 33 : 43, 8, 0, 0, Math.PI * 2)
        c.stroke()
      }
      if (plan.kind === 'counter' && !a.triggered && active) {
        c.strokeStyle = plan.palette.secondary
        c.lineWidth = 4
        c.beginPath()
        c.arc(p.x, p.y - 91, 65, p.face > 0 ? -0.95 : Math.PI - 0.95, p.face > 0 ? 0.95 : Math.PI + 0.95)
        c.stroke()
      } else if (!reduced || active) paintCue(c, art, m, p, on, x, y, reduced ? 5 : time, flash)
      if (active) {
        const color = plan.palette.secondary
        c.fillStyle = color
        c.strokeStyle = color
        c.lineWidth = 3
        if (plan.kind === 'beam')
          c.fillRect(Math.min(p.x, p.x + p.face * move.reach), y - 6, move.reach, 12)
        if (plan.kind === 'orbital') c.fillRect(x - 9, 0, 18, p.y)
        if (plan.kind === 'meteor') {
          c.beginPath()
          c.moveTo(p.x, 0)
          c.lineTo(x + 36, y)
          c.lineTo(x - 25, y)
          c.fill()
        }
        if (plan.kind === 'summon' || plan.kind === 'environment') {
          c.beginPath()
          c.moveTo(x - 32, p.y)
          c.lineTo(x + 6, y - 51)
          c.lineTo(x + 31, p.y)
          c.fill()
        }
        if (plan.prop && art[plan.prop]) {
          const img = art[plan.prop],
            ratio = 112 / Math.max(img.naturalWidth, img.naturalHeight)
          const w = img.naturalWidth * ratio,
            h = img.naturalHeight * ratio
          c.drawImage(img, x - w / 2, y - h / 2, w, h)
        }
      }
      c.restore()
    }
  }
}

export function finishCue(c: Pen, art: Art, m: Match, t: number, flash: boolean, reduced: boolean) {
  const f = m.finale!,
    p = m.players[f.owner]
  const ko = f.ko && t >= 33
  const age = t - (ko ? 33 : 15)
  if (age < 0 || age > 19) return
  c.save()
  c.globalAlpha *= (1 - age / 20) * (reduced ? 0.32 : 0.83)
  paintCue(c, art, m, p, ko ? 'knockout' : 'finisher', 410, 180, reduced ? 5 : age, flash, 1)
  c.restore()
}
