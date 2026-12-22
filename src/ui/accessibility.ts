import type { Match } from '../combat/combat.ts'
import { rules } from '../core/content.ts'

// The same accent serves as text on dark panels and as a background for dark buttons.
export function menuAccent(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance >= 0.32 ? hex : '#ffcf32'
}

// The menu is rebuilt on settings changes and remote player updates.
// Retain keyboard focus by action, never by its position in the DOM.
export function rememberFocus(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('button:focus-visible')
  if (!button) return
  const attr = [
    'data-tool',
    'data-id',
    'data-pick',
    'data-map',
    'data-slot',
    'data-copy',
    'data-edit',
    'data-rival',
    'data-swap',
  ].find((a) => button.hasAttribute(a))
  const selector = attr
    ? '[' + attr + '="' + CSS.escape(button.getAttribute(attr)!) + '"]'
    : button.classList.contains('back')
      ? '.back'
      : undefined
  return () => {
    const next = selector ? root.querySelector<HTMLButtonElement>(selector + ':enabled') : undefined
    const target = next ?? root.querySelector<HTMLButtonElement>('button.selected:enabled')
    target?.focus({ preventScroll: true })
  }
}

export class FightAnnouncements {
  private status: HTMLElement
  private last = ''
  private next = 0
  private phase = ''
  constructor(status: HTMLElement) {
    this.status = status
  }
  clear() {
    this.status.textContent = ''
    this.last = this.phase = ''
    this.next = 0
  }
  update(match: Match, now: number) {
    if (now < this.next && this.phase === match.phase) return
    this.next = now + 1200
    this.phase = match.phase
    const health = match.players.map(
      (p) => p.profile.name + ' ' + Math.ceil((Math.max(0, p.hp) / rules.life) * 4) * 25 + ' %',
    )
    const summary =
      match.phase === 'outro' && match.winner >= 0
        ? 'Ronda para ' + match.fighters[match.winner].name
        : 'Ronda ' + match.round + '. Vida aproximada. ' + health.join(', ')
    if (this.last === summary) return
    this.last = summary
    this.status.textContent = summary
  }
}
