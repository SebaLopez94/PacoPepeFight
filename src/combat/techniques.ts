import type { Fighter } from './combat.ts'
import type { Attack, Input } from '../core/content.ts'
import { rules as R } from '../core/content.ts'

export const cancelCost = 25
export const breakCost = 50
export const maxCharge = 30
export const chargeReady = 18
export const normal = (key: Attack) =>
  key === 'jab' || key === 'punch' || key === 'kick' || key === 'heavy'

export function wantsBreak(keys: Input) {
  return (
    (keys.pressed.has('heavy') && (keys.held.has('punch') || keys.pressed.has('punch'))) ||
    (keys.pressed.has('punch') && keys.held.has('heavy'))
  )
}

export function canCancel(p: Fighter) {
  const key = p.action?.key
  return key === 'slipper' || key === 'ram' || key === 'upper'
}

// Freeze only the final anticipation pose. The first active tick for a tap
// stays unchanged. Force release even if the device never sends a key-up.
export function windUp(p: Fighter, keys: Input) {
  const a = p.action!
  if ((a.key !== 'heavy' && a.key !== 'punch') || a.air || a.low || a.age !== p.moves[a.key].start - 1)
    return false
  if (!keys.held.has(a.key) || (a.charge ?? 0) >= maxCharge) return false
  a.charge = (a.charge ?? 0) + 1
  if (a.charge === chargeReady) p.announce('¡Cargado!', 32)
  return true
}

export function launchFollow(p: Fighter, t: Fighter, key: Attack) {
  if (!normal(key) || !t.juggle || (!t.height && !t.vy) || !p.action || p.action.lastHit < 0)
    return false
  return p.action.key === 'upper' || p.action.air || t.bounced
}

export function clearFall(p: Fighter) {
  p.juggle = 0
  p.wallReady = false
  p.bounced = false
  p.recoverDir = 0
}

export function wall(p: Fighter) {
  if (!p.wallReady || !p.hp || !p.height || !p.reaction?.launch) return false
  const side = p.x === R.edge ? -1 : p.x === R.width - R.edge ? 1 : 0
  if (!side || side * p.recoil <= 0) return false
  p.wallReady = false
  p.bounced = true
  p.juggle = 1
  p.recoil = -side * 4.4
  p.vy = 4.9
  p.stun = Math.max(p.stun, 26)
  p.reaction.duration = p.stun
  p.reaction.launch = p.vy
  p.reaction.direction = -side
  return true
}

export function escape(t: Fighter, p: Fighter) {
  t.energy -= breakCost
  for (const f of [p, t]) {
    clearFall(f)
    f.action = f.pending = f.reaction = f.flight = undefined
    f.jumpUntil = f.dashUntil = -1
    f.down = f.low = f.backing = false
    f.takeoffSide = f.guard = f.combo = f.progress = f.dash = f.vx = 0
    f.vy = f.height ? 1.4 : 0
  }
  t.stun = 0
  p.stun = 13
  const dir = Math.sign(p.x - t.x) || t.face
  p.recoil = dir * 9
  t.recoil = -dir * 3
  p.reaction = {
    attack: 'punch',
    response: 'stagger',
    direction: dir,
    low: false,
    duration: p.stun,
    force: 0.78,
  }
  t.announce('¡ROMPECOMBOS!', 48)
}
