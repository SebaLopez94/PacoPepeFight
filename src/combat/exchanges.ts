import type { Match } from './combat.ts'
import type { Impact } from './combat-types.ts'
import type { Input } from '../core/content.ts'
import { clamp, rules as R } from '../core/content.ts'
import { emit } from './combat-events.ts'
import { applyHit } from './hit-resolution.ts'
import { clashClose, clashEnd, clashTarget, grabPressed, gripFrames } from './defense.ts'

export type Grip = {
  owner: number
  age: number
  hit: Impact
  escapable: boolean
  anchor: number
  gap: number
}
export type Clash = { age: number; taps: number[]; winner: number; cpuAt: number }
export const releaseFrame = gripFrames + 12

function separatePair(m: Match, tech: boolean) {
  for (const p of m.players) {
    p.action = p.pending = p.reaction = undefined
    p.jumpUntil = p.dashUntil = -1
    p.vx = p.guard = p.dash = p.combo = p.progress = p.feint = p.evade = 0
    p.low = p.backing = false
    p.recoil = -p.face * (tech ? 4 : 7)
    if (tech) {
      p.techAt = m.tick
      p.announce('¡CONTRAAGARRE!', 36)
    }
  }
  m.freeze = tech ? 5 : 8
  if (tech) emit(m, 'tech', m.players[0])
}

// Decide from the same unresolved contacts for both seats.
export function intercept(m: Match, hits: Impact[], random: () => number) {
  const [a, b] = m.players
  if (
    a.action?.key === 'super' &&
    b.action?.key === 'super' &&
    a.action.lastHit <= 0 &&
    b.action.lastHit <= 0 &&
    hits.every((h) => h.key === 'super') &&
    m.players.every((p) => p.action!.age < p.moves.super.start + p.moves.super.beat!) &&
    (hits.length ||
      (a.hitbox && b.hitbox && Math.abs(a.x - b.x) <= a.moves.super.reach + b.moves.super.reach))
  ) {
    const cpuAt =
      m.mode === 'cpu'
        ? clashTarget + Math.round((random() - 0.5) * [36, 20, 10][m.settings.difficulty])
        : -1
    m.clash = { age: 0, taps: [-1, -1], winner: -1, cpuAt }
    for (const p of m.players) {
      p.action!.age = p.moves.super.start
      p.pending = undefined
    }
    m.freeze = 0
    emit(m, 'clash', a)
    return true
  }
  const hit = hits[0]
  if (hit?.key !== 'grab' || hits.some((h) => h.key !== 'grab')) return false
  const p = m.players[hit.owner],
    t = m.players[1 - hit.owner]
  if (t.action?.key === 'grab' && t.action.age <= t.moves.grab.start + 1) {
    separatePair(m, true)
    return true
  }
  m.grip = { owner: p.id, age: 0, hit, escapable: !t.stun, anchor: p.x, gap: Math.abs(t.x - p.x) }
  p.footwork.reset()
  t.footwork.reset()
  t.face = -p.face
  t.action = t.pending = t.reaction = undefined
  t.low = t.backing = false
  t.guard = t.stun = t.dash = t.evade = t.feint = t.vx = 0
  t.jumpUntil = t.dashUntil = -1
  p.vx = p.recoil = t.recoil = 0
  emit(m, 'grip', p)
  return true
}

export function gripStep(m: Match, keys: Input[], random: () => number) {
  const g = m.grip!
  const p = m.players[g.owner],
    t = m.players[1 - g.owner]
  const cpu = m.mode === 'cpu' && t.id === 1
  if (
    g.escapable &&
    g.age < gripFrames &&
    (cpu ? g.age === 6 && random() < [0.07, 0.22, 0.42][m.settings.difficulty] : grabPressed(keys[t.id]))
  ) {
    m.grip = undefined
    separatePair(m, true)
    return
  }
  // Keep the pair together, including in the corner. Move the thrower back
  // if there's no more room for the defender beyond the leading hand.
  const age = ++g.age
  const pull = clamp((age - gripFrames + 2) / 5, 0, 1)
  const rise = clamp((age - gripFrames - 3) / 5, 0, 1)
  const fling = clamp((age - releaseFrame + 3) / 3, 0, 1)
  const gap = g.gap + (66 - g.gap) * Math.min(1, age / 3) - 17 * pull + 16 * rise + 5 * fling
  const dir = g.hit.direction
  const anchor = g.anchor + dir * (4 * pull - 3 * rise + 4 * fling)
  p.x = clamp(anchor, R.edge + (dir < 0 ? gap : 0), R.width - R.edge - (dir > 0 ? gap : 0))
  t.x = clamp(p.x + dir * gap, R.edge, R.width - R.edge)
  t.height = 48 * rise * rise * (3 - 2 * rise) - 17 * fling * fling
  if (age < releaseFrame) return
  m.grip = undefined
  g.hit.x = t.x - dir * 16
  g.hit.y = t.y - 85
  applyHit(m, g.hit)
  if (t.down) {
    t.previousY = t.y
    t.vy = -1.1
    t.reaction!.launch = t.vy
  }
  if (p.action) p.action.age = p.moves.grab.start + p.moves.grab.active
}

export function clashStep(m: Match, keys: Input[]) {
  const duel = m.clash!
  // Only the first fresh edge counts. Holding the activation or mashing
  // cannot improve the score. Both players get the same target tick.
  if (duel.age < clashClose)
    for (const p of m.players) {
      const press =
        m.mode === 'cpu' && p.id === 1 ? duel.age === duel.cpuAt : keys[p.id].pressed.has('super')
      if (duel.taps[p.id] < 0 && press) duel.taps[p.id] = duel.age
    }
  duel.age++
  if (duel.age === clashTarget) emit(m, 'clashCue', m.players[0])
  if (duel.age === clashClose) {
    const [l, r] = duel.taps.map((t) => (t < 0 ? Infinity : Math.abs(t - clashTarget)))
    duel.winner = l === r ? -1 : l < r ? 0 : 1
    emit(m, 'clashResult', m.players[Math.max(0, duel.winner)])
  }
  if (duel.age < clashEnd) return
  m.clash = undefined
  if (duel.winner < 0) return separatePair(m, false)
  const p = m.players[duel.winner],
    t = m.players[1 - duel.winner]
  const move = p.moves.super
  p.action!.age = move.start + move.active - 1
  p.action!.lastHit = Math.floor((move.active - 1) / move.beat!)
  applyHit(m, {
    key: 'super',
    owner: p.id,
    last: true,
    direction: p.face,
    x: t.x,
    y: t.y - 98,
    blocked: false,
    response: 'stagger',
    low: false,
    air: false,
    charged: false,
    perfect: false,
    counter: false,
    rage: p.rage,
    projectile: false,
  })
  // The duel already supplied the cinematic.
  m.finale = undefined
}
