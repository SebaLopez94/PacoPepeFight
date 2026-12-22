import { breakCost } from './techniques.ts'
import { comboButtons } from './styles.ts'
import { rules as R, input } from '../core/content.ts'
import type { Button, Input } from '../core/content.ts'
import type { Match } from './combat.ts'

// The last held direction survives between decisions. One-off reactions never overwrite it.
export function cpuInput(
  state: Pick<Match, 'players' | 'settings' | 'shots' | 'tick' | 'slow' | 'freeze'>,
  previous: Input,
  random: () => number,
) {
  const [target, p] = state.players
  const level = state.settings.difficulty
  const distance = Math.abs(target.x - p.x)
  const forward = p.face === 1 ? 'right' : 'left',
    back = p.face === 1 ? 'left' : 'right'
  // Decide once at each opening, with no extra rolls during hitstop.
  if (!state.freeze && level && !(state.slow % 2)) {
    if (
      p.action?.key === 'heavy' &&
      p.action.age === 4 &&
      !p.feintCooldown &&
      target.backing &&
      random() < 0.22
    )
      return input([], ['taunt'])
    if (
      p.evadeCooldown === 0 &&
      !p.action &&
      !p.height &&
      !p.guard &&
      !p.stun &&
      p.lastDir === -p.face &&
      state.tick - p.lastTap === 2
    )
      return input([back], [back])
    if (
      p.stun &&
      target.combo === 2 &&
      p.stun === p.reaction?.duration &&
      p.energy >= breakCost &&
      random() < (level === 2 ? 0.55 : 0.18)
    )
      return input([], ['heavy', 'punch'])
    if (p.down && p.vy < 0) return input([distance < 105 ? back : forward])
    const a = p.action
    if (
      a &&
      a.lastHit >= 0 &&
      target.juggle &&
      (target.bounced ? target.stun === target.reaction?.duration : a.age === p.moves[a.key].start) &&
      !p.pending &&
      random() < (level === 2 ? 0.86 : 0.5)
    ) {
      return input([], [target.juggle === 2 ? 'jab' : 'punch'])
    }
  }
  if (
    !state.freeze &&
    p.progress &&
    p.action?.lastHit === 0 &&
    p.action.age === p.moves[p.action.key].start &&
    random() < [0.25, 0.62, 0.9][level]
  ) {
    const buttons = comboButtons[p.style.route[p.progress]]!.map((k) => (k === 'right' ? forward : k))
    return input(buttons, buttons)
  }
  if (state.freeze || state.tick % [27, 16, 9][level] !== 1) {
    previous.pressed.clear()
    return previous
  }
  const held: Button[] = [],
    pressed: Button[] = []
  const follow = p.style.follow
  const finisher = p.moves[follow]
  const range = finisher.reach ? finisher.reach + finisher.advance * finisher.active + 21 : R.width
  const canSpend =
    target.condition?.kind === p.style.kind &&
    target.condition.left > finisher.start &&
    !target.down &&
    !p.stun &&
    !p.action &&
    !p.guard &&
    !p.height &&
    distance <= range &&
    !(follow === 'punch' && p.condition?.kind === 'detention')
  const danger =
    (!!target.action && distance < 115) ||
    state.shots.some((s) => s.owner === 0 && Math.abs(s.x - p.x) < 135)
  if (danger && random() < [0.18, 0.44, 0.73][level]) {
    held.push(back)
    if (target.low || state.shots.some((s) => s.owner === 0 && s.diveAge !== undefined))
      held.push('down')
    else if (level && !p.evadeCooldown && !p.guard && !p.stun && !p.action && random() < 0.18)
      pressed.push(back)
  } else if (canSpend && random() < [0.2, 0.5, 0.78][level]) {
    // Use the same directional commands and jump timing as a human.
    if (p.style.kind === 'spam') pressed.push('up')
    for (const key of comboButtons[follow]!) {
      if (key === 'right') held.push(forward)
      else pressed.push(key)
    }
  } else if (
    !target.height &&
    !target.down &&
    target.backing &&
    distance <= p.moves.grab.reach + 21 &&
    random() < 0.55
  ) {
    pressed.push('jab', 'kick')
  } else if (distance > 92) {
    held.push(forward)
    const roll = random()
    if (roll < 0.15) pressed.push('up')
    else if (roll < 0.38) {
      if (distance > 176 && !p.moves.slipper.reach) {
        held.pop()
        if (p.profile.ability === 'travel' && target.low) held.push(back)
      }
      pressed.push('special')
    }
  } else if (random() < [0.62, 0.81, 0.96][level]) {
    const options: Button[] = ['heavy', 'kick', 'punch', 'jab', 'special']
    const attack =
      p.energy >= R.maxEnergy
        ? 'super'
        : random() < 0.35
          ? (p.style.route[0] as 'kick' | 'jab')
          : options[Math.floor(random() * options.length)]
    if (attack === 'special') held.push('down')
    if (
      (attack === 'kick' || attack === 'heavy') &&
      !target.low &&
      random() < (target.backing ? 0.75 : 0.22)
    )
      held.push('down')
    pressed.push(attack)
  } else held.push(back)
  Object.assign(previous, input(held, pressed))
  return previous
}
