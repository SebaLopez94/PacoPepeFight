import type { Fighter } from './fighter.ts'
import type { Impact } from './combat-types.ts'
import type { Attack, Input } from '../core/content.ts'

export const guardLimit = 100
export const evadeFrames = 9
export const gripFrames = 10
export const clashTarget = 42
export const clashClose = 55
export const clashEnd = 77

export function grabPressed(keys: Input) {
  const { pressed, held } = keys
  return (
    (pressed.has('jab') && (pressed.has('kick') || held.has('kick'))) ||
    (pressed.has('kick') && held.has('jab'))
  )
}

export function defends(p: Fighter, key: Attack, low: boolean, air: boolean) {
  if (key === 'grab' || !p.backing || p.height || p.action || p.stun || p.evade || p.feint) return false
  if (low) return p.low
  if (air || key === 'heavy' || key === 'upper') return !p.low
  return true
}

// Pressure from a multi-hit special is budgeted over the entire move.
export function wear(p: Fighter, hit: Impact) {
  if (hit.key === 'super') return Math.ceil((86 * p.moves.super.beat!) / p.moves.super.active)
  if (hit.charged) return 76
  if (hit.key === 'jab') return 23
  if (hit.key === 'kick') return 30
  if (hit.key === 'heavy' || hit.key === 'ram') return 51
  return hit.projectile ? 28 : 39
}

export function recoverDefense(p: Fighter) {
  if (p.evadeCooldown) p.evadeCooldown--
  if (p.feintCooldown) p.feintCooldown--
  // Retreating without taking pressure is free. Staying in the shell
  // after a block consumes guard, but only another contact can break it.
  if (p.guardDelay && p.backing && !p.guard && !p.stun && !p.action) {
    p.guardWear = Math.min(guardLimit - 1, p.guardWear + 1.25)
  }
  if (p.guardDelay) p.guardDelay--
  else if (p.guardWear && !p.backing && !p.guard && !p.stun)
    p.guardWear = Math.max(0, p.guardWear - 0.35)
}
