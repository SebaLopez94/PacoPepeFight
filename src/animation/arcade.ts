import type { Fighter, Match } from '../combat/combat.ts'
import type { Pose } from '../core/content.ts'
import { tile } from './sprites.ts'
import { gripFrames } from '../combat/defense.ts'

// Each row is a sequence of complete drawings. A named pose uses the
// character's original atlas, including its prop and exact contact frame.
export const cel = {
  coil: 0,
  extend: 1,
  straight: 2,
  overshoot: 3,
  return: 4,
  lift: 5,
  knee: 6,
  kick: 7,
  drop: 8,
  lower: 9,
  dip: 10,
  rise: 11,
  upper: 12,
  drive: 13,
  stride: 14,
  step: 15,
  up: 16,
  front: 17,
  down: 18,
  laugh: 19,
  flinch: 20,
  snap: 21,
  gut: 22,
  win: 23,
  lose: 24,
  duck: 25,
  short: 26,
  sweep: 27,
  tuck: 28,
  fly: 29,
  ready: 30,
  release: 31,
  rush: 32,
  cue: 33,
  peak: 34,
  plant: 35,
  fold: 36,
  retract: 37,
  recover: 38,
  cover: 39,
  grip: 40,
  pull: 41,
  hoist: 42,
  throw: 43,
  caught: 44,
} as const
export const arcadeCells = 45
type Frame = number | Pose | undefined
type Action = NonNullable<Fighter['action']>

function normal(p: Fighter, a: Action, f: number, end: number): Frame {
  const leg = a.key === 'kick' || a.key === 'heavy'
  const quick = a.key === 'jab' || a.key === 'kick'
  const slap = p.profile.rig === 'juan'
  const miss = a.lastHit < 0
  if (a.air) {
    if (f < 0) return f < -3 ? 'jump' : cel.tuck
    if (end < 0) return leg && !slap && p.profile.rig !== 'paco' && f < 2 ? cel.fly : undefined
    if (end < 3) return cel.tuck
    return 'jump'
  }
  if (a.low) {
    const half = leg && !slap ? cel.sweep : cel.short
    if (f < 0) return f < -5 ? 'low' : cel.duck
    if (end < 0) return
    if (end < (miss ? 5 : 2)) return half
    if (end < 7) return cel.dip
    if (end < 9) return cel.duck
    return 'low'
  }
  const ready = p.angry ? 'fedUp' : 'idle'
  const settle = a.blocked ? cel.cover : cel.return
  if (leg) {
    if (f < 0) {
      if (f < -10) return a.fromStep ? cel.step : cel.return
      if (f < (quick ? -4 : -7)) return slap ? cel.return : cel.plant
      if (f < (quick ? -2 : -4)) return cel.lift
      return cel.knee
    }
    if (end < 0) {
      // Keep Juan's open hand and the inventor's boxing-glove boot.
      if (slap || p.profile.rig === 'paco') return
      return cel.kick
    }
    // Let the foot travel past the opponent only on a miss. On a block
    // the shin springs back directly into a tighter chamber.
    const recoil = end - (miss ? (quick ? 3 : 4) : 0)
    if (recoil < 0) return cel.drop
    if (recoil < (quick ? 2 : 4)) {
      if (slap && miss) return cel.recover
      return a.blocked ? cel.lower : cel.fold
    }
    if (recoil < (quick ? 5 : 8)) return slap ? cel.lower : cel.plant
    if (recoil < (quick ? 9 : 13)) return settle
    return ready
  }
  if (f < 0) {
    if (f < -6) return a.fromStep ? cel.step : cel.return
    if (f < -2 || (a.charge ?? 0) > 2) return cel.coil
    return slap ? cel.fold : cel.extend
  }
  if (end < 0) return quick && !slap ? cel.straight : undefined
  // Only a committed cross carries enough momentum to bend at the waist.
  // A missed jab stays high. Never reload the shoulder on the way out.
  if (miss && !quick && end < 4) return cel.overshoot
  if (miss && !quick && end < 9) return cel.recover
  if (end < (quick ? (miss ? 4 : 2) : 4)) return slap ? cel.plant : cel.retract
  if (end < (quick ? 7 : miss ? 14 : 10)) return settle
  return ready
}

function special(p: Fighter, a: Action, f: number, end: number): Frame {
  const id = p.profile.rig
  if (a.key === 'upper') {
    if (f < 0) {
      if (f < -3) return id === 'seba' ? 'brew' : cel.dip
      return cel.rise
    }
    if (end < 0) return f < 4 || p.angry ? undefined : cel.upper
    if (p.height) return end < 4 ? cel.tuck : 'jump'
    if (end < 9) return cel.dip
    return cel.return
  }
  if (a.key === 'grab') {
    if (f < -2) return cel.coil
    if (end < 0) return cel.grip
    if (end < 6) return a.lastHit < 0 ? cel.overshoot : cel.throw
    if (end < 10) return a.lastHit < 0 ? cel.return : cel.pull
    if (end < 15) return cel.return
    return 'idle'
  }
  if (a.key === 'ram') {
    if (f < 0) return f < -5 ? cel.step : f < -2 ? cel.dip : cel.drive
    if (end < 0) {
      if (id === 'emilio' || id === 'lazaro' || id === 'pilar' || id === 'aj') return
      if (f >= 4 && f < 9 && a.lastHit < 0) return cel.rush
      return
    }
    if (end < 4) return a.lastHit < 0 ? cel.stride : cel.drive
    if (end < 8) return cel.dip
    if (end < 12) return cel.step
    if (end < 16) return cel.return
    return 'idle'
  }
  if (a.key === 'slipper') {
    if (id === 'aj') return
    if (f < 0) {
      if (f < -10) return cel.return
      if (id === 'seba') return f >= -6 ? cel.ready : undefined
      return f < -6 ? cel.ready : undefined
    }
    if (end < 0) return
    if (end < 5 && id !== 'coca') return cel.release
    if (end < 10) return cel.return
    return 'idle'
  }
  if (a.key === 'super') {
    if (f < 0)
      return a.age === 0 || id === 'emilio' || id === 'lazaro' ? undefined : f < -4 ? cel.cue : undefined
    const beat = p.moves.super.beat!
    if (end < 0) {
      if (f % beat < 4) return
      if (end >= -beat) return cel.peak
      if (f % beat >= beat - 3 && id !== 'emilio' && id !== 'lazaro') return cel.cue
      return
    }
    if (end < 6) return cel.peak
    if (end < 11) return id === 'emilio' ? 'mix' : id === 'lazaro' ? 'board' : cel.cue
    if (end < 16) return cel.return
    return 'idle'
  }
}

// No animation timer in the renderer. The same simulation frame always
// selects the same drawing, including a contact held across multiple refreshes.
export function arcadeFrame(p: Fighter, m: Match, a: Fighter['action']): Frame {
  const t = m.players[1 - p.id]
  if (m.phase === 'intro') return
  if (m.phase === 'playing') {
    if (m.grip) {
      if (m.grip.owner !== p.id) return cel.caught
      return m.grip.age < gripFrames ? cel.grip : m.grip.age < gripFrames + 5 ? cel.pull : cel.hoist
    }
    if (p.evade) return p.evade > 6 ? cel.cover : p.evade > 2 ? cel.step : cel.return
    if (p.feint) return p.feint >= 3 ? cel.retract : cel.return
    if (p.guardBroken && p.stun < 34) return p.stun > 10 ? cel.gut : cel.recover
  }
  if (m.phase === 'outro' || m.phase === 'finished') {
    if (m.winner !== p.id) {
      if (p.height || p.vy > 0) return
      if (p.hp) return m.age < 12 ? cel.flinch : m.age < 32 ? cel.down : m.age < 46 ? cel.gut : cel.lose
      const floor = p.reaction?.grounded ?? 0
      if (floor >= 28) return cel.lose
      return
    }
    if (!a) {
      if (p.height) return
      // Bridge the held final hit into the celebration, even though
      // combat has already discarded its active hitbox.
      const last = p.finishingAction
      if (last && m.age >= 18 && m.age < 26 && !last.air && !last.low) {
        if (last.key === 'kick' || last.key === 'heavy')
          return m.age < 22 ? cel.fold : p.profile.rig === 'juan' ? cel.lower : cel.plant
        if (last.key === 'punch' || last.key === 'jab')
          return m.age < 22 ? (p.profile.rig === 'juan' ? cel.plant : cel.retract) : cel.return
      }
      if (m.age < 34) return cel.down
      if (m.age < 43) return cel.laugh
      if (m.age < 56) return 'victory'
      return cel.win
    }
  } else if (p.reaction || p.stun || p.guard) return
  const glance =
    (t.down && t.vy <= 0 && t.height < 31) || (t.reaction?.grounded !== undefined && !t.action)
  if (a) {
    const move = p.moves[a.key],
      f = a.age - move.start,
      end = f - move.active
    if (glance && !p.height && !a.air && !a.low && a.lastHit >= 0 && end >= 9 && a.key !== 'super')
      return cel.down
    if (a.key === 'jab' || a.key === 'punch' || a.key === 'kick' || a.key === 'heavy')
      return normal(p, a, f, end)
    return special(p, a, f, end)
  }
  if (p.height || p.low || p.resting) return
  const tech = m.tick - p.techAt
  if (tech < 2) return cel.grip
  if (tech < 5) return cel.retract
  if (tech < 8 && !p.vx) return cel.cover
  const turn = m.tick - p.turnedAt
  if (turn < 3) return cel.front
  if (turn < 6) return t.height > 45 ? cel.up : cel.return
  if (turn < 9 && t.height <= 45) return p.vx ? cel.step : cel.return
  if (t.height > 58 && Math.abs(t.x - p.x) < 72 && !t.down) return cel.up
  if (glance && !p.vx) return (t.reaction?.grounded ?? 0) > 8 ? cel.laugh : cel.down
  const release = m.tick - p.guardReleasedAt
  if (release < 3 && !p.vx && !p.angry) return cel.cover
  if (release < 6) return p.vx ? cel.step : cel.return
}

// The intermediate shoe is halfway from each fighter's resting stance to
// the pivot, measured at 170 units. Juan uses this drawing for a raised palm.
const footPlant: Record<string, number> = {
  churumbel: 7,
  aj: 2,
  coca: 7,
  seba: 1,
  pilar: 5,
  lazaro: 8,
  juan: 10,
  emilio: 5,
  paco: 5,
  fede: 7,
}

export function arcadeOffset(p: Fighter, frame: number) {
  if (frame === cel.grip) return 7
  if (frame === cel.throw) return 12
  const slap = p.profile.rig === 'juan'
  if (frame === cel.plant) return footPlant[p.profile.rig]
  if (frame === cel.return && !slap) return 3
  if ((frame >= cel.lift && frame <= cel.lower) || frame === cel.fold) {
    if (slap) return frame === cel.drop ? 17 : 6
    return p.profile.rig === 'pilar' ? 21 : 15
  }
  if (frame === cel.straight) return p.profile.rig === 'paco' ? 5 : 9
  if (frame === cel.overshoot) return 14
  if (frame === cel.retract || frame === cel.recover) return 7
  if (frame === cel.extend) return 4
  if (frame === cel.sweep || frame === cel.short) return 9
  if (frame === cel.fly) return 17
  if (frame === cel.tuck) return 2
  if (frame === cel.rush || frame === cel.release) return 9
  if (frame === cel.snap) return -6
  return 0
}

export function paintArcade(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  frame: number,
  alt: boolean,
  size: number,
  offset: number,
) {
  const column = frame % 5
  const row = Math.floor((frame + (alt ? arcadeCells : 0)) / 5)
  const lift = frame === cel.tuck || frame === cel.fly ? 14 : 0
  c.drawImage(img, column * tile, row * tile, tile, tile, -size / 2 + offset, -size - lift, size, size)
}
