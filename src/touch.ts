import { buttons } from './content.ts'
import type { Button, Input } from './content.ts'
import { icon, logo } from './lettering.ts'

export const touchLabels = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  jab: 'PUÑO',
  punch: 'PUÑO+',
  kick: 'PIE',
  heavy: 'PIE+',
  special: 'ESP',
  super: 'FIN',
  taunt: 'PROVOCAR',
  grab: 'AGARRE',
}
type Key = keyof typeof touchLabels
const arrows: Button[] = ['left', 'up', 'right', 'down']

function keyButton(key: Key) {
  const label = key === 'grab' ? 'Agarre' : buttons[key]
  return `<button data-key="${key}" aria-label="${label}">${touchLabels[key]}</button>`
}

// Use the full disc, including the space between arrows. A diagonal keeps
// the horizontal direction held while adding the jump or crouch edge.
function directions(x: number, y: number): Button[] {
  if (x * x + y * y < 0.035) return []
  const keys: Button[] = []
  if (Math.abs(x) > Math.abs(y) * 0.42) keys.push(x < 0 ? 'left' : 'right')
  if (Math.abs(y) > Math.abs(x) * 0.5) keys.push(y < 0 ? 'up' : 'down')
  return keys
}

export class TouchControls {
  private contacts = new Map<number, Button[]>()
  private pending = new Set<Button>()
  private root: HTMLElement
  private stick: HTMLElement
  private stickId?: number
  private exit: HTMLButtonElement
  private finisher: HTMLButtonElement
  private brand: HTMLElement
  private keys: HTMLButtonElement[]

  constructor(root: HTMLElement, back: () => void) {
    this.root = root
    root.innerHTML = `
      <div class="touch-brand" aria-hidden="true"></div>
      <div class="touch-tip"><b>ESP</b> Especial <b>FIN</b> Definitivo al 100 %</div>
      <div class="touch-left">
        <button class="touch-menu"></button>
        <div class="stick" role="group" aria-label="Movimiento">
          ${arrows.map(keyButton).join('')}<i></i>
        </div>
      </div>
      <div class="touch-right">
        <div class="aux">${keyButton('grab')}${keyButton('taunt')}</div>
        <div class="attacks">${(['jab', 'punch', 'special', 'kick', 'heavy', 'super'] as const).map(keyButton).join('')}</div>
      </div>`
    this.stick = root.querySelector('.stick')!
    this.brand = root.querySelector('.touch-brand')!
    this.finisher = root.querySelector('[data-key="super"]')!
    this.keys = [...root.querySelectorAll<HTMLButtonElement>('[data-key]')]
    this.exit = root.querySelector('.touch-menu')!
    this.exit.onclick = back
    root.oncontextmenu = (e) => e.preventDefault()
    root.onpointerdown = (e) => {
      const target = e.target as HTMLElement
      if (this.exit.contains(target) || e.button !== 0) return
      const key = target.closest<HTMLElement>('[data-key]')?.dataset.key as Key | undefined
      if (this.stick.contains(target)) {
        if (this.stickId !== undefined) return
        this.stickId = e.pointerId
        this.move(e)
      } else if (key) {
        this.set(e.pointerId, key === 'grab' ? ['jab', 'kick'] : [key])
      } else return
      e.preventDefault()
      root.setPointerCapture(e.pointerId)
    }
    root.onpointermove = (e) => {
      if (this.stickId === e.pointerId) this.move(e)
    }
    root.onpointerup =
      root.onpointercancel =
      root.onlostpointercapture =
        (e) => {
          if (!this.contacts.delete(e.pointerId)) return
          if (e.pointerId === this.stickId) this.center()
          this.paint()
        }
  }

  show(visible: boolean, online: boolean) {
    this.root.hidden = !visible
    // The title screen also uses these SVG identifiers.
    this.brand.innerHTML = visible ? logo() : ''
    if (!visible) return
    this.exit.setAttribute('aria-label', online ? 'Salir de la partida' : 'Pausa')
    this.exit.innerHTML = online ? icon('back') + ' SALIR' : icon('pause')
  }

  // Measure only after orientation changes or entering combat. Keep the
  // bottom HUD between the two thumbs when it shares their vertical space.
  layout(width: number, height: number, scale: number, top: number, portrait: boolean) {
    const bottom = top + scale * 720
    const space = height - bottom
    this.root.style.setProperty('--pad-width', width + 'px')
    const buttons = this.root.querySelector<HTMLElement>('.touch-right')!
    const gap = Math.max(0, space - this.stick.parentElement!.offsetHeight - 12)
    this.root.style.paddingBottom = portrait ? 12 + gap * 0.43 + 'px' : ''
    const tip = this.root.querySelector<HTMLElement>('.touch-tip')!
    tip.hidden = !portrait || gap < 80
    tip.style.top = bottom + gap * 0.28 + 'px'
    this.brand.hidden = !portrait || top < 58
    this.brand.style.height = top + 'px'
    if (portrait || buttons.offsetTop >= bottom) return 1
    return Math.min(1, (buttons.offsetLeft - width / 2) / (640 * scale))
  }

  showEnergy(full: boolean) {
    this.finisher.classList.toggle('ready', full)
  }

  private move(e: PointerEvent) {
    const r = this.stick.getBoundingClientRect()
    const x = ((e.clientX - r.left) * 2) / r.width - 1
    const y = ((e.clientY - r.top) * 2) / r.height - 1
    const scale = 100 / Math.max(1, Math.hypot(x, y))
    this.stick.style.setProperty('--dx', x * scale + '%')
    this.stick.style.setProperty('--dy', y * scale + '%')
    this.set(e.pointerId, directions(x, y))
  }

  private set(id: number, keys: Button[]) {
    const previous = this.contacts.get(id)
    for (const key of keys) if (!previous?.includes(key)) this.pending.add(key)
    this.contacts.set(id, keys)
    this.paint()
  }

  private paint() {
    const held = [...this.contacts.values()]
    for (const button of this.keys) {
      const key = button.dataset.key as Key
      const active = held.some((keys) =>
        key === 'grab' ? keys.includes('jab') && keys.includes('kick') : keys.includes(key),
      )
      button.classList.toggle('active', active)
    }
  }

  private center() {
    this.stickId = undefined
    this.stick.style.removeProperty('--dx')
    this.stick.style.removeProperty('--dy')
  }

  clear() {
    this.contacts.clear()
    this.pending.clear()
    this.center()
    this.paint()
  }

  merge(input: Input) {
    for (const keys of this.contacts.values()) for (const key of keys) input.held.add(key)
    // Preserve taps shorter than one simulation tick, including online stalls.
    for (const key of this.pending) {
      input.held.add(key)
      input.pressed.add(key)
    }
    this.pending.clear()
  }
}
