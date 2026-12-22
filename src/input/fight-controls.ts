import { actions, input } from '../core/content.ts'
import type { Settings } from '../core/content.ts'
import type { Controllers } from './gamepads.ts'
import type { TouchControls } from './touch.ts'

export class FightControls {
  private readonly held = new Set<string>()
  private readonly pressed = new Set<string>()
  private readonly players = [input(), input()]

  press(code: string) {
    this.held.add(code)
    this.pressed.add(code)
  }
  release(code: string) {
    this.held.delete(code)
  }
  isHeld(code: string) {
    return this.held.has(code)
  }
  clear() {
    this.held.clear()
    this.pressed.clear()
  }

  // A tap that began and ended between ticks must still reach the next step.
  // Read only when advancing. A stalled online frame must not consume taps.
  read(
    bindings: Settings['keys'],
    pads: Pick<Controllers, 'merge'>,
    touch?: Pick<TouchControls, 'merge'>,
  ) {
    for (let i = 0; i < this.players.length; i++) {
      const keys = this.players[i]
      keys.held.clear()
      keys.pressed.clear()
      for (const action of actions) {
        const code = bindings[i][action]
        const tap = this.pressed.has(code)
        if (tap) keys.pressed.add(action)
        if (tap || this.held.has(code)) keys.held.add(action)
      }
      pads.merge(i, keys)
      if (i === 0) touch?.merge(keys)
    }
    this.pressed.clear()
    return this.players
  }
}
