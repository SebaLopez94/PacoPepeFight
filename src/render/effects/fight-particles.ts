import type { Match } from '../../combat/combat.ts'
import type { Profile } from '../../core/content.ts'
import { drawDust } from '../../animation/jump.ts'
import type { Landing } from '../../animation/jump.ts'
import { gold } from '../canvas-painter.ts'
import type { CanvasPainter } from '../canvas-painter.ts'

type Particle = { x: number; y: number; vx: number; vy: number; ttl: number; color: string }

const accents: Record<Profile['ability'], string> = {
  chamuyo: '#78e1ff',
  diesel: '#ffc047',
  patent: '#ffe054',
  patience: '#ff9258',
  rage: '#ff7229',
  steps: '#79e6ff',
  interest: '#ff8bc8',
  travel: '#62ffeb',
  discipline: '#ff83b4',
  afk: '#63fa79',
}

export class FightParticles {
  private particles: Particle[] = []
  private spare: Particle[] = []
  private landings: Landing[] = []
  private flash = 0

  reset() {
    this.spare.push(...this.particles)
    this.particles.length = 0
    this.landings = []
    this.flash = 0
  }
  emit(m: Pick<Match, 'events' | 'fighters'>) {
    for (const ev of m.events) {
      if (ev.kind === 'land') {
        this.landings.push({ x: ev.x, force: ev.force ?? 1, age: 0, body: !!ev.attack })
        continue
      }
      if (ev.kind !== 'hit' && ev.kind !== 'block' && ev.kind !== 'super') continue
      if (ev.kind === 'super') this.flash = 5
      const owner = m.fighters[ev.kind === 'hit' || ev.kind === 'block' ? 1 - ev.player : ev.player]
      const accent = owner.sprites?.accent ?? accents[owner.ability]
      const force = ev.force ?? 1
      for (let j = 0; j < 4 + 13 * force; j++) {
        const directed = ev.direction && j % 3
        const angle = directed
          ? (ev.low ? 0.3 : ev.attack === 'upper' ? -1.32 : -0.3) + (Math.random() - 0.5) * 1.65
          : Math.random() * Math.PI * 2
        const v = Math.random() * (3 + force * 4) + 1
        const spark = this.spare.pop() ?? { x: 0, y: 0, vx: 0, vy: 0, ttl: 0, color: '' }
        spark.x = ev.x
        spark.y = ev.y
        spark.vx = Math.cos(angle) * v * (ev.direction ?? 1)
        spark.vy = Math.sin(angle) * v
        spark.ttl = Math.random() * 9 + 6
        spark.color = ev.kind === 'block' ? '#65ffff' : j % 2 ? accent : j % 4 ? gold : '#fff'
        this.particles.push(spark)
      }
    }
  }
  advance(dt: number) {
    const flashing = this.flash > 0
    this.flash = Math.max(0, this.flash - dt)
    let alive = 0
    for (const p of this.particles) {
      p.ttl -= dt
      if (p.ttl <= 0) {
        this.spare.push(p)
        continue
      }
      p.x += p.vx * dt
      p.y += (p.vy + 0.09 * dt) * dt
      p.vy += 0.18 * dt
      this.particles[alive++] = p
    }
    this.particles.length = alive
    if (this.landings.length) {
      let count = 0
      for (const cloud of this.landings) if ((cloud.age += dt) < 18) this.landings[count++] = cloud
      this.landings.length = count
    }
    return flashing
  }
  drawLandings(c: CanvasRenderingContext2D, arena: string) {
    for (const cloud of this.landings) drawDust(c, arena, cloud)
  }
  drawSparks(paint: CanvasPainter) {
    for (const p of this.particles) paint.rect(p.x, p.y, Math.max(1, p.ttl / 3), 2, p.color)
  }
}
