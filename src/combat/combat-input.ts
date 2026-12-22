import { cancelCost, breakCost, wantsBreak, canCancel, escape } from './techniques.ts'
import { rules as R } from '../core/content.ts'
import type { Attack, Input } from '../core/content.ts'
import type { Command } from './combat-types.ts'
import type { Fighter } from './fighter.ts'
import type { Match } from './combat.ts'
import { emit } from './combat-events.ts'
import { grabPressed } from './defense.ts'

function selectAttack(p: Fighter, keys: Input): Attack | undefined {
  const { held, pressed } = keys
  if (pressed.has('super') && p.energy >= R.maxEnergy && !p.height) return 'super'
  if (pressed.has('special') && !p.height) {
    if (held.has('down')) return 'upper'
    return held.has(p.face > 0 ? 'right' : 'left') ? 'ram' : 'slipper'
  }
  // During an attack the previous light button may still be held. Only
  // two fresh edges (including the pad trigger) are an intentional grab.
  if (
    !p.height &&
    ((pressed.has('jab') && pressed.has('kick')) || (!p.action && !p.pending && grabPressed(keys)))
  )
    return 'grab'
  for (const key of ['punch', 'heavy', 'jab', 'kick', 'taunt'] as const)
    if (pressed.has(key) && !(key === 'punch' && p.condition?.kind === 'detention')) return key
}

export function progressAfter(route: Attack[], progress: number, key: Attack) {
  // A missed branch must end the route. Restarting it on the very same
  // hit lets AJ loop kick → jab → kick forever against the wall.
  return route[progress] === key ? progress + 1 : 0
}

export function canLink(p: Fighter, from: Attack, to: Attack, progress: number) {
  return !!p.moves[from].chain?.includes(to) || (progress > 0 && p.style.route[progress] === to)
}

// A link belongs to a particular strike. Even an early press can wait for
// its final active frame, but cannot leak out as a new attack after a miss.
export function queueAttack(p: Fighter, command: Command, tick: number) {
  const a = p.action
  const route = p.style.route
  const progress = a && a.lastHit < 0 ? progressAfter(route, p.progress, a.key) : p.progress
  const first = p.pending
  if (first && (first.link || !a) && first.expires > tick) {
    if (first.next) return
    const after = progressAfter(route, progress, first.key)
    if (canLink(p, first.key, command.key, after)) {
      first.next = command
      return
    }
  }
  const remaining = a ? p.moves[a.key].start + p.moves[a.key].active - a.age : 0
  const link = !!a && (a.lastHit >= 0 || remaining > 0) && canLink(p, a.key, command.key, progress)
  p.pending = { ...command, link, expires: tick + (link ? Math.max(R.buffer, remaining) : R.buffer) }
}

// Sample button edges before hitstop and slow motion consume this step.
export function readCommands(
  state: Pick<Match, 'players' | 'tick' | 'shots' | 'freeze' | 'events'>,
  inputs: Input[],
) {
  for (const p of state.players) {
    const keys = inputs[p.id]
    if (p.pending && p.pending.expires <= state.tick) p.pending = undefined
    if (!keys.pressed.size) continue
    const other = state.players[1 - p.id]
    const a = p.action
    if (
      keys.pressed.has('taunt') &&
      a &&
      (a.key === 'heavy' || a.key === 'punch') &&
      !a.air &&
      !a.low &&
      !a.charge &&
      !p.feintCooldown &&
      a.age < p.moves[a.key].start - 1
    ) {
      p.action = p.pending = undefined
      p.jumpUntil = p.dashUntil = -1
      p.feint = 6
      p.feintCooldown = 42
      emit(state, 'feint', p)
      continue
    }
    if (p.stun && other.combo >= 2 && wantsBreak(keys)) {
      if (p.energy < breakCost) {
        p.announce('Falta energía · 50 %', 28)
        continue
      }
      escape(p, other)
      state.freeze = Math.max(state.freeze, 6)
      state.shots = state.shots.filter((s) => s.owner !== other.id)
      emit(state, 'break', p)
      continue
    }
    if (keys.pressed.has('taunt') && canCancel(p)) {
      if (p.energy < cancelCost) {
        p.announce('Falta energía · 25 %', 28)
        continue
      }
      p.energy -= cancelCost
      p.action = p.pending = undefined
      p.announce('¡CANCELADO!', 32)
      emit(state, 'cancel', p)
      continue
    }
    if (keys.pressed.has('up')) p.jumpUntil = state.tick + R.jumpBuffer
    const dir = Number(keys.pressed.has('right')) - Number(keys.pressed.has('left'))
    if (dir && !p.height && p.condition?.kind !== 'spam') {
      const double = p.lastDir === dir && state.tick - p.lastTap <= R.dashWindow
      p.dashUntil = double ? state.tick + R.jumpBuffer : -1
      p.lastDir = dir
      p.lastTap = state.tick
    }
    const key = selectAttack(p, keys)
    if (key) {
      // Remember the variation on the button edge, including queued cancels.
      const back = key === 'slipper' && keys.held.has(p.face > 0 ? 'left' : 'right')
      const limited = back && p.profile.ability === 'interest'
      const diving = back && p.profile.ability === 'travel'
      queueAttack(p, { key, low: keys.held.has('down'), limited, diving }, state.tick)
    }
  }
}
