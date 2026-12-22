import { rings } from './effects/excavator.ts'
import { toast } from '../fighters/paco.ts'
import { drone } from './effects/drone.ts'
import { droneAltitude } from '../fighters/lazaro.ts'
import { recordShot } from './effects/indie.ts'
import { rules as R, clamp } from '../core/content.ts'
import { stamp } from './effects/stickers.ts'
import type { Match } from '../combat/combat.ts'
import { CanvasPainter, gold, ink } from './canvas-painter.ts'

// A projectile is drawn at the interpolated position without changing its hit box.
export function drawProjectiles(paint: CanvasPainter, m: Match, fraction: number, debug: boolean) {
  const c = paint.c
  for (const s of m.shots) {
    c.save()
    const lag = m.freeze || debug ? 0 : 1 - fraction
    const life = s.life + lag
    // The seated AJ launches from lower down. The tissue rises to its normal
    // flight path over the first few ticks, without changing collision timing.
    const projectile = m.players[s.owner].moves.slipper.pose
    const sneeze = projectile === 'sneeze'
    const lift = sneeze && !debug ? clamp(1 - (R.throwLife - s.life - lag) / 6, 0, 1) ** 2 : 0
    c.translate(s.x - lag * s.dx - Math.sign(s.dx) * 24 * lift, s.y + 31 * lift)
    const spec = m.fighters[s.owner].sprites
    if (spec) {
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 22, spec.accent + 'b0')
      if (spec.projectile) c.drawImage(paint.art[spec.projectile], -20, -20, 40, 40)
      else {
        paint.rect(-18, -5, 26, 10, spec.accent)
        paint.rect(-6, -8, 14, 16, '#fffada')
      }
      c.restore()
      continue
    }
    if (projectile === 'mate') {
      c.scale(Math.sign(s.dx), 1)
      const age = Math.ceil(R.width / Math.abs(s.dx)) - s.life - lag
      for (let j = 0; j < 6; j++) {
        const d = (age * 4 + j * 8) % 48
        if (d < age * 5)
          paint.rect(-10 - d, -4 - 9 * Math.sin(d / 14) + j, 6, 2, j % 2 ? '#7dddff' : '#fff5db')
      }
      c.rotate(Math.sin(age * 0.22) * 0.25)
      stamp(c, 'mate', 0, -4, 2)
      c.restore()
      continue
    }
    if (projectile === 'toaster') {
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 20, '#ffb31899')
      toast(c, Math.ceil(R.width / Math.abs(s.dx)) - s.life - lag)
      c.restore()
      continue
    }
    if (projectile === 'smokeRing') {
      c.scale(Math.sign(s.dx), 1)
      rings(c, life)
      c.restore()
      continue
    }
    if (projectile === 'finger') {
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 22, '#ffb818bd')
      paint.rect(-37, -2, 37, 5, '#ff6322')
      paint.rect(-26, -1, 26, 2, '#fff5b6')
      paint.rect(-22, -7, 14, 2, gold)
      paint.rect(-28, 6, 16, 2, gold)
      stamp(c, 'spark', 0, 0, 1.8)
      c.restore()
      continue
    }
    if (projectile === 'launch') {
      c.scale(Math.sign(s.dx), 1)
      if (s.diveAge !== undefined) {
        const alt = droneAltitude(s.diveAge - lag)
        c.translate(0, R.ground - alt - s.y)
        if (alt < 40) {
          for (let j = 0; j < 4; j++) {
            const u = ((s.diveAge - lag + j * 3) % 12) / 12
            paint.rect(-10 - u * 36, alt - 3 - 10 * u, 7 - u * 5, 2, '#ffc364')
          }
        }
        c.rotate(Math.atan2(droneAltitude(s.diveAge - 1) - droneAltitude(s.diveAge), Math.abs(s.dx)))
      }
      paint.glow(0, 0, 23, s.diveAge !== undefined ? '#ff723dde' : '#4efdebaa')
      for (let i = 0; i < 3; i++) paint.rect(-35 - ((life + i * 3) % 11), -6 + i * 5, 14, 1, '#eefffc')
      drone(c, life)
      c.restore()
      continue
    }
    if (projectile === 'paperPlane') {
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 25, '#68ecff88')
      for (let i = 0; i < 3; i++) paint.rect(-32 - ((life + 3 * i) % 9), -6 + i * 6, 12, 1.5, '#fff7de')
      c.beginPath()
      c.moveTo(-16, -7)
      c.lineTo(17, -3)
      c.lineTo(-12, 8)
      c.lineTo(-6, 0)
      c.closePath()
      c.lineJoin = 'round'
      c.lineWidth = 3
      c.strokeStyle = ink
      c.stroke()
      c.fillStyle = '#fff'
      c.fill()
      c.beginPath()
      c.moveTo(-6, 0)
      c.lineTo(15, -3)
      c.lineTo(-12, 8)
      c.fillStyle = '#9babe5'
      c.fill()
      paint.rect(-5, -4, 5, 2, '#ed2441')
      c.restore()
      continue
    }
    if (projectile === 'toss') {
      const limited = s.sideBAge !== undefined
      const age = limited ? s.sideBAge! - lag : Math.ceil(R.width / Math.abs(s.dx)) - life
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 26, limited ? '#ff8b267a' : '#48ffda77')
      recordShot(c, age, limited)
      c.restore()
      continue
    }
    if (projectile === 'puff') {
      c.scale(Math.sign(s.dx), 1)
      paint.glow(0, 0, 23, '#6dff9dc9')
      for (let j = 5; j >= 0; j--) {
        const x = 4 - 6 * j
        const y = Math.round(Math.sin(life / 4 + j) * 4)
        const r = 9 - j
        c.globalAlpha = 1 - j * 0.15
        paint.rect(x - r, y - r + 3, r * 2, r * 2 - 6, '#154636')
        paint.rect(x - r + 3, y - r, r * 2 - 6, r * 2, '#154636')
        paint.rect(x - r + 2, y - r + 4, r * 2 - 4, r * 2 - 8, '#62ed89')
        paint.rect(x - r + 4, y - r + 2, r * 2 - 8, r * 2 - 4, '#aaffac')
        paint.rect(x, y - r + 2, 3, 3, '#fff')
      }
      c.globalAlpha = 1
      stamp(c, 'leaf', 2, Math.sin(life / 4) * 2, 1.5)
      c.restore()
      continue
    }
    c.rotate(life * 0.42)
    if (sneeze) {
      paint.glow(0, 0, 20, '#a8fffbc4')
      paint.rect(-10, -8, 20, 16, ink)
      paint.rect(-7, -11, 14, 22, ink)
      paint.rect(-8, -6, 16, 12, 'white')
      paint.rect(-5, -9, 10, 18, '#fffceb')
      paint.rect(-4, -2, 6, 6, '#aebadd')
      paint.rect(2, -5, 4, 4, '#accce9')
      c.restore()
      continue
    }
    c.restore()
  }
}
