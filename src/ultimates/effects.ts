import type { UltimatePlan, CueEvent, VisualEffect } from './catalog.ts'
import type { Fighter } from '../combat/fighter.ts'
import type { Art } from '../render/canvas-painter.ts'
import { drawCel } from '../animation/sprites.ts'
import type { Match } from '../combat/combat.ts'
import { palette, poses } from '../core/content.ts'

type Pen = CanvasRenderingContext2D
const tau = Math.PI * 2
// Reuse a deterministic radial distribution. No clocks, random draws or
// particle objects are needed when replaying a frame after rollback.
const rays = Array.from({ length: 24 }, (_, i) => ({
  x: Math.cos(i * 2.4),
  y: Math.sin(i * 2.4),
  speed: 54 + ((i * 43) % 87),
}))

function circle(c: Pen, x: number, y: number, r: number, sy = 1) {
  c.beginPath()
  c.ellipse(x, y, r, r * sy, 0, 0, tau)
  c.stroke()
}
function burst(c: Pen, n: number, outer: number, inner: number) {
  c.beginPath()
  for (let i = 0; i < 2 * n; i++) {
    const r = i % 2 ? inner : outer
    c.lineTo(Math.cos((i * Math.PI) / n) * r, Math.sin((i * Math.PI) / n) * r)
  }
  c.closePath()
  c.fill()
}
function bolt(c: Pen, length: number, seed: number) {
  c.beginPath()
  c.moveTo(0, 0)
  for (let j = 1; j <= 9; j++) c.lineTo((j * length) / 9, Math.sin(j * 24 + seed) * 9)
  c.stroke()
}

// Each effect owns its drawing state. Coordinates are relative to the
// actual contact or actor, and positive x always points towards the rival.
function draw(
  c: Pen,
  fx: VisualEffect,
  t: number,
  plan: UltimatePlan,
  m: Match,
  p: Fighter,
  art: Art,
  flash: boolean,
) {
  const { primary: a, secondary: b } = plan.palette
  const u = Math.min(1, t / 16),
    q = (t / 16) % 1
  c.fillStyle = c.strokeStyle = a
  c.lineWidth = 3
  switch (fx) {
    case 'zoom':
    case 'cameraShake':
    case 'portraitCutIn':
    case 'darken':
      return // Owned by camera and intro, outside the local transform.
    case 'starburst':
    case 'sunburst':
      c.rotate(t * 0.03)
      burst(c, fx === 'starburst' ? 9 : 22, 112 - 52 * q, 20)
      c.fillStyle = b
      burst(c, 7, 67 - 36 * q, 13)
      return
    case 'shockwave':
    case 'frostRing':
    case 'ring':
    case 'bassDrop':
    case 'shield': {
      const flat = fx === 'bassDrop' ? 0.23 : fx === 'shield' ? 2 : 1
      const r = fx === 'shield' ? 30 : fx === 'ring' ? 50 + 9 * Math.sin(t * 0.3) : 15 + q * 102
      c.lineWidth = 6 - 4 * q
      circle(c, 0, 0, r, flat)
      c.lineWidth = 1.5
      c.strokeStyle = b
      circle(c, 0, 0, r + 6, flat)
      if (fx === 'frostRing')
        for (let i = 0; i < 12; i++) {
          c.rotate(tau / 12)
          c.fillRect(r - 3, -2, 18, 4)
        }
      return
    }
    case 'fracture':
    case 'electricBurst':
    case 'electricAura':
    case 'lightning': {
      const crack = fx === 'fracture'
      const count = fx === 'lightning' ? 3 : fx === 'electricAura' ? 11 : 7
      if (count === 3) c.rotate(-Math.PI / 2)
      for (let i = 0; i < count; i++) {
        c.save()
        c.rotate(count === 3 ? (i - 1) * 0.19 : (i * tau) / count)
        if (fx === 'electricAura') c.translate(41, 0)
        c.lineWidth = crack ? 3 : 5
        c.strokeStyle = a
        const length = count === 3 ? 245 : fx === 'electricAura' ? 38 : 60 + u * 58
        const seed = i * 7 + (crack || !flash ? 0 : Math.floor(t / 3))
        bolt(c, length, seed)
        c.lineWidth = 1.6
        c.strokeStyle = b
        bolt(c, length, seed)
        c.restore()
      }
      return
    }
    case 'gears':
    case 'sigil':
    case 'stamp':
    case 'prism': {
      c.rotate(fx === 'stamp' ? -0.22 : t * 0.05)
      const r = fx === 'stamp' ? 75 - 26 * u : 62
      if (fx === 'stamp') {
        c.lineWidth = 7
        c.strokeRect(-r, -r * 0.6, 2 * r, 1.2 * r)
        c.fillStyle = b
        burst(c, 5, 28, 12)
      } else if (fx === 'gears') {
        circle(c, 0, 0, r)
        circle(c, 0, 0, r * 0.78)
        for (let i = 0; i < 12; i++) {
          c.rotate(tau / 12)
          c.fillRect(r, -6, 9, 12)
        }
      } else {
        if (fx === 'sigil') circle(c, 0, 0, r + 4)
        for (let i = 0; i < 3; i++) {
          c.rotate(tau / 3)
          c.beginPath()
          c.moveTo(0, -r)
          c.lineTo(r * 0.87, r * 0.5)
          c.lineTo(-r * 0.87, r * 0.5)
          c.closePath()
          c.stroke()
          c.rotate(0.18)
        }
      }
      return
    }
    case 'orbit':
    case 'vortex':
    case 'heatwave':
    case 'wind':
    case 'soundWave':
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = i % 2 ? a : b
        const r = 24 + ((i * 19 + t * 3) % 87)
        c.lineWidth = 1 + (i % 3)
        c.beginPath()
        if (fx === 'soundWave') c.ellipse(-54, 0, r, r * 0.8, 0, -1.2, 1.2)
        else if (fx === 'orbit') c.ellipse(0, 0, r, 18, t * 0.04 + i, 0, tau)
        else if (fx === 'vortex') c.arc(0, 0, r, t * 0.2 + i, t * 0.2 + i + 3.9)
        else c.ellipse(0, i * 26 - 51, r, 13, fx === 'wind' ? -0.2 : 0, 0, Math.PI)
        c.stroke()
      }
      return
    case 'beam':
    case 'piston':
    case 'fireTrail':
    case 'slash':
    case 'meteor': {
      if (fx === 'meteor') c.rotate(1.05)
      if (fx === 'slash') c.rotate(-0.8)
      const h = fx === 'piston' ? 23 : fx === 'slash' ? 5 : 15
      c.fillRect(-97, -h, 194, h * 2)
      c.fillStyle = b
      c.fillRect(-97, -h * 0.35, 194, h * 0.7)
      if (fx === 'piston') {
        c.fillStyle = '#322542'
        for (let i = -89; i < 87; i += 20) c.fillRect(i, -h, 6, h * 2)
      }
      if (fx === 'fireTrail' || fx === 'meteor')
        for (let i = 0; i < 18; i++) c.fillRect(i * 9 - 100, Math.sin(i * 9 + t) * 23, 17, 5)
      return
    }
    case 'equalizer':
      for (let i = -15; i <= 15; i++) {
        const h = 12 + 44 * Math.abs(Math.sin(t * 0.25 + i * 0.61)) * Math.cos(i / 11)
        c.fillStyle = i % 4 ? a : b
        c.fillRect(i * 7, -h, 5, h * 2)
      }
      return
    case 'eclipse':
    case 'blackout':
    case 'powerFailure':
      c.fillStyle = '#0a061c'
      if (fx === 'eclipse') {
        c.beginPath()
        c.arc(0, 0, 85, 0, tau)
        c.fill()
        circle(c, 0, 0, 87)
      } else {
        c.globalAlpha *= fx === 'blackout' ? 0.72 : 0.58 * (1 - u)
        c.fillRect(-1300, -400, 2600, 800)
        if (fx === 'powerFailure') {
          c.strokeStyle = b
          bolt(c, 157, Math.floor(t / 4))
        }
      }
      return
    case 'afterimage':
    case 'silhouette': {
      const img = art[palette(m.fighters, p.id)]
      if (!img) return
      const clip = p.profile.sprites?.clips.super
      const cell = clip
        ? clip.frames[clip.contactFrame ?? Math.floor(clip.frames.length / 2)]
        : poses[p.moves.super.pose]
      if (fx === 'silhouette') c.filter = 'brightness(0)'
      for (let i = 1; i <= (fx === 'silhouette' ? 1 : 3); i++) {
        c.globalAlpha *= 0.55
        drawCel(c, img, cell, -85 - (fx === 'afterimage' ? i * 24 : 0), -85, 170)
      }
      return
    }
    default:
      for (let i = 0; i < rays.length; i++) {
        const { x, y, speed } = rays[i]
        const v = (i * 41 + t * 5) % 200
        c.fillStyle = i % 3 ? a : b
        switch (fx) {
          case 'speedLines':
          case 'streaks':
          case 'warp':
            c.save()
            if (fx === 'warp') c.rotate(i * 2.4)
            c.fillRect(
              fx === 'warp' ? v : -v,
              fx === 'warp' ? 0 : i * 9 - 107,
              fx === 'streaks' ? 32 : 76,
              (i % 3) + 1,
            )
            c.restore()
            break
          case 'rain':
          case 'snow':
          case 'confetti':
            c.fillRect(
              x * 118 + (fx === 'snow' ? Math.sin(t * 0.1 + i) * 12 : 0),
              v - 100,
              fx === 'rain' ? 2 : 5,
              fx === 'rain' ? 21 : fx === 'snow' ? 4 : 9,
            )
            break
          case 'smoke':
          case 'mist':
          case 'bubbles':
          case 'embers':
            if (fx === 'bubbles') circle(c, x * 84, 96 - v, 2 + (i % 8))
            else {
              c.save()
              c.globalAlpha *= (1 - v / 200) * (fx === 'embers' ? 1 : 0.2)
              const s = fx === 'embers' ? 4 : fx === 'mist' ? 31 : 18
              c.fillRect(x * 79, 98 - v, s, s)
              c.restore()
            }
            break
          case 'stars':
          case 'sparks':
          case 'dust':
          case 'boulders':
          case 'iceShards':
          case 'debris': {
            const gravity = fx === 'stars' || fx === 'sparks' ? 0 : 80 * q * q
            const r = 12 + q * speed
            c.save()
            c.translate(x * r, fx === 'dust' ? 71 + y * r * 0.24 : y * r + gravity)
            c.rotate(i * 2.4 + t * 0.04)
            if (fx === 'stars') burst(c, 4, 7, 2)
            else if (fx === 'iceShards') {
              c.beginPath()
              c.moveTo(0, 0)
              c.lineTo(24, 5)
              c.lineTo(0, 9)
              c.fill()
            } else
              c.fillRect(
                0,
                0,
                fx === 'sparks' ? 15 : fx === 'boulders' ? 17 : 7,
                fx === 'sparks' ? 2 : fx === 'boulders' ? 14 : 6,
              )
            c.restore()
            break
          }
          default: {
            const missing: never = fx
            return missing
          }
        }
      }
  }
}

export function paintCue(
  c: Pen,
  art: Art,
  m: Match,
  p: Fighter,
  on: CueEvent,
  x: number,
  y: number,
  t: number,
  flash: boolean,
  dir = p.face,
) {
  const plan = p.profile.ultimate
  if (t < 0) return
  for (const fx of plan.cues[on]) {
    c.save()
    c.translate(x, y)
    c.scale(dir, 1)
    draw(c, fx, t, plan, m, p, art, flash)
    c.restore()
  }
}
