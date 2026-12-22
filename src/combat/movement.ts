import { gaits } from '../animation/gaits.ts'
import { clearFall, wall } from './techniques.ts'
import { riseTicks } from '../animation/gaits.ts'
import { rules as R, clamp } from '../core/content.ts'
import type { Fighter } from './fighter.ts'
import type { Match } from './combat.ts'
import { emit } from './combat-events.ts'

export function moveFighter(
  state: Pick<Match, 'phase' | 'events' | 'freeze' | 'players' | 'tick'>,
  p: Fighter,
  dt = 1,
) {
  // The last get-up drawings are interruptible. They grant no extra stun
  // or invulnerability, and use the same slow-motion clock as a finishing KO.
  const r = p.reaction
  if (r?.launch) {
    r.step = dt
    if (r.grounded !== undefined) r.grounded += dt
    if (
      !p.stun &&
      (p.action || p.vx || p.low || p.flight || (r.grounded ?? 0) >= riseTicks[p.profile.rig])
    )
      p.reaction = undefined
  }
  p.x = clamp(p.x + (p.vx + p.recoil) * dt, R.edge, R.width - R.edge)
  p.recoil *= R.friction ** dt
  if (p.vy || p.height) {
    const verticalSpeed = p.vy
    p.height += verticalSpeed * dt
    p.vy -= R.gravity * dt
    if (state.phase === 'playing' && wall(p)) {
      emit(state, 'wall', p, p.y - 62)
      state.freeze = Math.max(state.freeze, 4)
      state.players[1 - p.id].announce('¡REBOTE!', 36)
    }
    if (p.height <= 0) {
      if (p.reaction?.launch) {
        p.reaction.grounded = 0
        if (p.hp) p.recoil = 0
        if (p.hp && p.recoverDir && state.phase === 'playing') {
          p.recoil = p.recoverDir * 5.7
          p.stun = Math.max(p.stun, 7)
          p.reaction.roll = p.recoverDir
        }
        clearFall(p)
      }
      const force = clamp(-verticalSpeed / R.jump, 0.25, 1.3)
      if (p.flight) {
        p.flight.landed = state.tick
        p.flight.force = force
      }
      p.height = 0
      p.vy = 0
      if (p.action?.air) {
        p.action = undefined
        if (p.pending?.link) p.pending = undefined
      }
      // Keep a single confirmed ground contact, even when the art rebounds.
      if (r?.launch) {
        const weight = clamp(0.38 + force * 0.62 + r.force * 0.32, 0.6, 1.35)
        emit(state, 'land', p, p.y, r.attack, weight)
      } else emit(state, 'land', p, p.y, undefined, force)
    }
  }
}
export function separate(players: Fighter[]) {
  const [a, b] = players
  if (Math.abs(a.height - b.height) > 84) return
  const [left, right] = a.x <= b.x ? [a, b] : [b, a]
  const diff = R.pushDistance - (right.x - left.x)
  if (diff <= 0) return
  left.x = clamp(left.x - diff / 2, R.edge, R.width - R.edge - R.pushDistance)
  right.x = left.x + R.pushDistance
}

export function updateFootwork(p: Fighter) {
  if (p.action || p.stun || p.guard || p.height || p.low) p.footwork.reset()
  else {
    const distance = p.vx ? (p.x - p.previousX) * p.face : 0
    const gait = gaits[p.angry ? 'fedUp' : p.profile.rig]
    p.footwork.travel(distance, gait, p.dash > 0)
  }
}
