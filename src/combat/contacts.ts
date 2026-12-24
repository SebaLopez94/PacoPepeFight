import { chargeReady, normal } from './techniques.ts'
import { sideB } from '../fighters/seba.ts'
import { droneAltitude } from '../fighters/lazaro.ts'
import { rules as R, clamp } from '../core/content.ts'
import type { Attack } from '../core/content.ts'
import type { Box, Impact, Projectile, ResponsePose } from './combat-types.ts'
import type { Fighter } from './fighter.ts'
import type { Match } from './combat.ts'
import { defends, evadeFrames } from './defense.ts'

const overlaps = (a: Box, b: Box) =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h
// Collect both players' contacts before applying damage, including double KOs.
export function contacts(state: Pick<Match, 'players' | 'shots' | 'events'>) {
  const hits: Impact[] = []
  const record = (p: Fighter, t: Fighter, key: Attack, box: Box, last = false, shot?: Projectile) => {
    const hurt = t.hurtbox
    const direction = shot ? Math.sign(shot.dx) : p.face
    // Capture the overlap now. By the time a remote input is confirmed both
    // fighters may have moved or turned, and the projectile may be gone.
    const left = Math.max(box.x, hurt.x),
      right = Math.min(box.x + box.w, hurt.x + hurt.w)
    const top = Math.max(box.y, hurt.y),
      bottom = Math.min(box.y + box.h, hurt.y + hurt.h)
    const kind = key === 'super' ? p.profile.ultimate.kind : undefined
    const low = shot
      ? shot.diveAge !== undefined && shot.y >= R.ground - 50
      : !!p.action?.low || kind === 'environment'
    const blocked =
      kind !== 'execution' && defends(t, key, low, kind === 'meteor' || (!shot && !!p.action?.air))
    let height = (top + bottom) / 2
    if (shot) height = shot.y
    else if (key === 'upper') height = t.y - 111
    else if (p.action?.air && (key === 'jab' || key === 'punch')) height = top + 4
    else if (low && (key === 'jab' || key === 'punch')) height = top
    else if (!low && p.profile.ability === 'patience') height = t.y - 108
    else if (!low && (key === 'kick' || key === 'heavy')) height = top + (bottom - top) * 0.1
    // Resolve before either fighter changes stance in a simultaneous hit.
    const y = clamp(height, top, bottom)
    // Capture before resolving either side of a trade. Scale the entire
    // super once, without penalising longer cinematics for their own beats.
    if (key === 'super' && p.action && !blocked)
      p.action.superScale ??= Math.max(R.superFloor, R.comboScale ** p.combo)
    let response: ResponsePose = 'face'
    if (blocked) response = 'guard'
    else if (key === 'upper') response = 'upper'
    else if (t.juggle && !shot) response = 'face'
    else if (low && (shot || key === 'kick' || key === 'heavy')) response = 'leg'
    else if (low || key === 'ram' || key === 'grab' || t.y - y < hurt.h * 0.6) response = 'body'
    else if (key === 'punch' || (!p.moves[key].down && p.moves[key].push >= 4)) response = 'stagger'
    hits.push({
      response,
      x: direction > 0 ? left + (right - left) * 0.28 : right - (right - left) * 0.28,
      y,
      direction,
      air: !!p.action?.air && !shot,
      charged: !shot && (p.action?.charge ?? 0) >= chargeReady,
      superScale: key === 'super' ? p.action?.superScale : undefined,
      perfect:
        !blocked &&
        !shot &&
        normal(key) &&
        !!t.action &&
        normal(t.action.key) &&
        t.action.age < t.moves[t.action.key].start &&
        t.moves[t.action.key].start - t.action.age <= 3 &&
        !t.action.charge,
      projectile: !!shot,
      owner: p.id,
      key,
      last,
      blocked,
      low,
      rage: p.rage,
      counter: !!t.action && t.action.age < t.moves[t.action.key].start,
    })
  }
  for (const p of state.players) {
    const t = state.players[1 - p.id],
      a = p.action,
      box = p.hitbox
    if (
      !a ||
      !box ||
      ((a.key === 'grab' || (a.key === 'super' && p.profile.ultimate.kind === 'execution')) && t.height)
    )
      continue
    if (t.evade > evadeFrames - 4 && !a.low && a.key !== 'super') continue
    if (t.down && !(t.height && t.juggle && normal(a.key) && (a.air || t.bounced))) continue
    const move = p.moves[a.key]
    const frame = a.age - move.start
    const segment = move.beat ? Math.floor(frame / move.beat) : 0
    if (segment === a.lastHit || !overlaps(box, t.hurtbox)) continue
    a.lastHit = segment
    record(p, t, a.key, box, !!move.beat && (segment + 1) * move.beat >= move.active)
  }
  if (state.shots.length) {
    for (const s of state.shots) {
      if (s.sideBAge !== undefined && s.sideBAge++ === sideB.leadIn) s.dx = Math.sign(s.dx) * sideB.fast
      if (s.diveAge !== undefined) s.y = R.ground - droneAltitude(++s.diveAge)
      s.x += s.dx
    }
    // Both shots advance before the test. Sweep the relative horizontal
    // distance so a fast record cannot tunnel through an incoming shot.
    for (let i = 0; i < state.shots.length; i++) {
      const a = state.shots[i]
      if (!a.life) continue
      for (let j = i + 1; j < state.shots.length; j++) {
        const b = state.shots[j]
        if (!b.life || a.owner === b.owner || Math.abs(a.y - b.y) > 14) continue
        const gap = a.x - b.x
        const previous = gap - a.dx + b.dx
        if (Math.min(previous, gap) > 22 || Math.max(previous, gap) < -22) continue
        a.life = b.life = 0
        state.events.push({ kind: 'collide', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, player: a.owner })
        break
      }
    }
    let alive = 0
    for (const s of state.shots) {
      if (!s.life) continue
      const target = state.players[1 - s.owner]
      const box = { x: s.x - 11, y: s.y - 6, w: 22, h: 12 }
      const dodged = target.evade > evadeFrames - 4 && s.y < R.ground - 50
      if (!target.down && !dodged && overlaps(box, target.hurtbox)) {
        record(state.players[s.owner], target, 'slipper', box, false, s)
        continue
      }
      if (--s.life > 0 && s.x > -15 && s.x < R.width + 15) state.shots[alive++] = s
    }
    state.shots.length = alive
  }
  // A committed counter absorbs one strike, then opens its own contact
  // window on the following simulation tick. Throws and supers beat it.
  for (let i = hits.length - 1; i >= 0; i--) {
    const hit = hits[i]
    if (hit.key === 'grab' || hit.key === 'super') continue
    const t = state.players[1 - hit.owner],
      a = t.action
    if (a?.key !== 'super' || t.profile.ultimate.kind !== 'counter' || a.triggered) continue
    const move = t.moves.super
    if (a.age < move.start || a.age >= move.start + move.active) continue
    a.triggered = true
    a.age = move.start + move.active - 5
    hits.splice(i, 1)
  }
  return hits
}
