import { buttons, rules } from '../core/content.ts'
import { comboButtons } from '../combat/styles.ts'
import type { Fighter } from '../combat/combat.ts'
import type { Button, Input } from '../core/content.ts'
import { icon, logo } from '../render/lettering.ts'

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
const symbols: Partial<Record<Key, string>> = {
  jab: 'fist',
  punch: 'fist',
  kick: 'boot',
  heavy: 'boot',
  special: 'bolt',
  super: 'star',
}

function keyButton(key: Key) {
  const label = key === 'grab' ? 'Agarre' : buttons[key]
  const symbol = symbols[key]
  return `<button data-key="${key}" aria-label="${label}">${symbol ? icon(symbol) : ''}${touchLabels[key]}</button>`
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
  private surface: HTMLElement
  private angle = 0
  private combo: HTMLElement
  private comboId = ''
  private progress = -1

  constructor(root: HTMLElement, back: () => void, turn: () => void) {
    this.root = root
    this.surface = root.parentElement!
    // WebKit can start a page gesture even when the first contact is on
    // the stick. Keep native single-finger scrolling in the guide.
    const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01
    const syncZoom = () => document.body.classList.toggle('zoomed', zoomed())
    window.visualViewport?.addEventListener('resize', syncZoom)
    syncZoom()
    const stopGesture = (event: Event) => {
      if (!zoomed() && event.cancelable) event.preventDefault()
    }
    for (const type of ['gesturestart', 'gesturechange'])
      document.addEventListener(type, stopGesture, { passive: false })
    document.addEventListener(
      'touchstart',
      (event) => {
        if (event.touches.length > 1) stopGesture(event)
      },
      { passive: false },
    )
    root.innerHTML = `
      <div class="touch-brand" aria-hidden="true"></div>
      <div class="touch-combo" hidden><strong></strong><div></div></div>
      <div class="touch-left">
        <div class="touch-options">
          <button class="touch-menu"></button>
          <button class="touch-turn" aria-label="Girar pantalla">${icon('rotate')}</button>
        </div>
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
    this.combo = root.querySelector('.touch-combo')!
    this.finisher = root.querySelector('[data-key="super"]')!
    this.keys = [...root.querySelectorAll<HTMLButtonElement>('[data-key]')]
    this.exit = root.querySelector('.touch-menu')!
    this.exit.onclick = back
    root.querySelector<HTMLButtonElement>('.touch-turn')!.onclick = turn
    root.oncontextmenu = (e) => e.preventDefault()
    root.onpointerdown = (e) => {
      const target = e.target as HTMLElement
      if (target.closest('.touch-options') || e.button !== 0) return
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

  // Rotate just the play surface if the OS has auto-rotation disabled. A
  // subsequent physical turn hands orientation back to the browser.
  turn() {
    this.angle = this.angle ? 0 : document.body.clientWidth < document.body.clientHeight ? 90 : -90
  }

  measure() {
    const w = document.body.clientWidth,
      h = document.body.clientHeight
    if ((this.angle === 90 && w >= h) || (this.angle === -90 && w < h)) this.angle = 0
    const width = this.angle ? h : w,
      height = this.angle ? w : h
    const style = this.surface.style
    style.width = width + 'px'
    style.height = height + 'px'
    style.transform = `translate(-50%, -50%) rotate(${this.angle}deg)`
    style.setProperty('--pad-width', width + 'px')
    style.setProperty('--pad-height', height + 'px')
    return { width, height }
  }

  horizontal(e: MouseEvent, r: DOMRect) {
    if (this.angle === 90) return (e.clientY - r.top) / r.height
    if (this.angle === -90) return (r.bottom - e.clientY) / r.height
    return (e.clientX - r.left) / r.width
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
    this.root.classList.toggle('rails', !portrait && height - bottom < 195)
    const left = this.stick.parentElement!
    const right = this.root.querySelector<HTMLElement>('.touch-right')!
    const gap = Math.max(0, height - bottom - Math.max(left.offsetHeight, right.offsetHeight) - 12)
    this.root.style.paddingBottom = portrait ? 12 + gap * 0.32 + 'px' : ''
    this.combo.hidden = !portrait || gap < 86
    this.combo.style.top = bottom + gap * 0.33 + 'px'
    this.brand.hidden = !portrait || top < 58
    this.brand.style.height = top + 'px'
    if (portrait || Math.min(left.offsetTop, right.offsetTop) >= bottom) return 0
    const margin = Math.max(left.offsetLeft + left.offsetWidth, width - right.offsetLeft)
    return (width / 2 - margin - 5) / (2 * scale)
  }

  update(player: Fighter) {
    this.finisher.classList.toggle('ready', player.energy === rules.maxEnergy)
    if (this.combo.hidden) return
    const id = player.profile.id + player.face
    const step =
      player.signatureTime > 48 && !player.progress ? player.style.route.length : player.progress
    const row = this.combo.lastElementChild!
    if (this.comboId !== id) {
      this.comboId = id
      this.combo.firstElementChild!.textContent = player.style.name
      row.replaceChildren(
        ...player.style.route.map((attack) => {
          const key = document.createElement('span')
          key.textContent =
            attack === 'grab'
              ? touchLabels.grab
              : comboButtons[attack]!.map(
                  (k) => touchLabels[k === 'right' && player.face < 0 ? 'left' : k],
                ).join('+')
          return key
        }),
      )
      this.progress = -1
    }
    if (this.progress === step) return
    this.progress = step
    for (const [i, key] of [...row.children].entries()) {
      key.className = i < step ? 'done' : i === step ? 'next' : ''
    }
  }

  private move(e: PointerEvent) {
    const r = this.stick.getBoundingClientRect()
    const x = this.horizontal(e, r) * 2 - 1
    const y =
      this.angle === 90
        ? ((r.right - e.clientX) * 2) / r.width - 1
        : this.angle === -90
          ? ((e.clientX - r.left) * 2) / r.width - 1
          : ((e.clientY - r.top) * 2) / r.height - 1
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
