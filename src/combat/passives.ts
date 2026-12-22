import { pedometer } from '../fighters/aj.ts'
import { beach } from '../fighters/coca.ts'
import { travelBonus } from '../fighters/lazaro.ts'
import type { Input } from '../core/content.ts'
import type { Fighter } from './fighter.ts'
import type { Match } from './combat.ts'
import { emit } from './combat-events.ts'

export function countSteps(state: Pick<Match, 'events'>, p: Fighter, amount: number) {
  if (p.boosted) return
  p.steps = Math.min(pedometer.goal, p.steps + amount)
  if (p.boosted) {
    p.gain(pedometer.energy)
    p.announce('¡20.000! Me voy a casa.', 90)
    emit(state, 'goal', p)
  }
}

// Award movement before resolving contacts. A completed step goal can affect this hit.
export function rewardMovement(state: Pick<Match, 'events' | 'players'>, p: Fighter) {
  if (p.takeoffSide && !p.height) {
    if ((p.x - state.players[1 - p.id].x) * p.takeoffSide > 0) {
      p.trips++
      p.gain(travelBonus)
      p.announce('¡Cambio de aires! +' + travelBonus, 48)
      emit(state, 'boarding', p)
    }
    p.takeoffSide = 0
  }
  if (p.profile.ability !== 'steps' || p.boosted || p.height || p.stun || p.guard) return
  const stride = p.action?.key === 'ram' ? p.moves.ram.advance * p.face : p.vx
  const distance = (p.x - p.previousX) * Math.sign(stride)
  if (distance <= 0) return
  countSteps(state, p, Math.round(Math.min(distance, Math.abs(stride)) * pedometer.perUnit))
}

// Even an otherwise idle fighter loses rest on the tick a hit lands.
export function updateRest(p: Fighter, keys: Input) {
  if (p.profile.ability !== 'afk') return
  const busy =
    p.action ||
    p.stun ||
    p.guard ||
    p.height ||
    p.dash ||
    p.vx ||
    p.low ||
    keys.held.size ||
    keys.pressed.size ||
    p.x !== p.previousX
  p.idleTicks = busy ? 0 : p.idleTicks + 1
  const elapsed = p.idleTicks - beach.delay
  if (elapsed > 0 && elapsed % beach.interval === 0) p.gain(beach.energy)
}
