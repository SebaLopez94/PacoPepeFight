import type { Attack } from '../core/content.ts'
import type { Effect } from './combat-types.ts'
import type { Fighter } from './fighter.ts'

export function emit(
  state: { events: Effect[] },
  kind: Effect['kind'],
  p: Fighter,
  y = p.y - 80,
  attack?: Attack,
  force?: number,
) {
  state.events.push({ kind, x: p.x, y, player: p.id, attack, force })
}
