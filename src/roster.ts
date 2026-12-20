import { fede } from './fede.ts'
import { paco } from './paco.ts'
import { emilio } from './emilio.ts'
import { juan } from './juan.ts'
import { aj } from './aj.ts'
import { coca } from './coca.ts'
import { seba } from './seba.ts'
import { lazaro } from './lazaro.ts'
import { pilar } from './pilar.ts'
import { churumbel, palette } from './content.ts'
import type { Mode } from './content.ts'
import { pixel, icon } from './lettering.ts'

const columns = 4
const slots = 12
export const roster = [churumbel, aj, coca, seba, pilar, lazaro, juan, emilio, paco, fede]
export type Direction = 'left' | 'right' | 'up' | 'down'
const wrap = (n: number, total: number) => (n + total) % total

export class Selection {
  readonly fighters: typeof roster
  constructor(fighters = roster) {
    this.fighters = fighters
  }
  positions = [0, 0]
  ready = [false, false]
  mode: Mode = 'versus'
  reset(mode: Mode) {
    this.mode = mode
    this.positions = [0, mode === 'versus' ? 1 : 0]
    this.resetReady()
  }
  resetReady() {
    this.ready = [false, this.mode !== 'versus']
  }
  get pointerPlayer() {
    return this.ready.indexOf(false)
  }
  pointAt(index: number) {
    const player = this.pointerPlayer
    if (player < 0 || !this.fighters[index] || this.positions[player] === index) return false
    this.positions[player] = index
    return true
  }
  cycleOpponent() {
    if (this.mode !== 'versus') this.positions[1] = wrap(this.positions[1] + 1, this.fighters.length)
  }
  get count() {
    return Math.max(slots, Math.ceil(this.fighters.length / columns) * columns)
  }
  get picks() {
    return this.positions.map((index) => this.fighters[index])
  }
  get available() {
    return this.positions.every((i) => i < this.fighters.length)
  }
  move(player: number, dir: Direction) {
    if (this.ready[player]) return
    const current = this.positions[player]
    const horizontal = dir === 'left' || dir === 'right'
    const delta = dir === 'left' || dir === 'up' ? -1 : 1
    this.positions[player] = horizontal
      ? current - (current % columns) + wrap((current % columns) + delta, columns)
      : wrap(current + delta * columns, this.count)
  }
  lock(player: number) {
    if (!this.picks[player]) return false
    this.ready[player] = true
    return true
  }
  unlock(player: number) {
    if (!this.ready[player] || (player === 1 && this.mode !== 'versus')) return false
    this.ready[player] = false
    return true
  }
}

export function spriteStyle(s: Selection, player: number) {
  const fighter = s.picks[player]
  const atlas = fighter ? palette(s.picks, player) : churumbel.colors[0]
  return (
    'background-image:var(--art-' +
    atlas +
    ');background-size:300% ' +
    (fighter ?? churumbel).rows * 100 +
    '%'
  )
}
export function spritePreview(s: Selection, player: number) {
  const style = spriteStyle(s, player)
  return s.picks[player]
    ? `<canvas class="sprite" width="224" height="224" data-player="${player}" aria-hidden="true" style="${style}"></canvas>`
    : `<div class="sprite silhouette" style="${style}"></div>`
}
function portrait(fighter: (typeof roster)[number]) {
  return `<span aria-hidden="true" class="portrait ${fighter.id}" style="background-image:var(--art-${fighter.portrait})"></span>`
}

function preview(s: Selection, player: number, pad: string | undefined, confirm: string, touch: boolean) {
  const auto = player === 1 && s.mode !== 'versus'
  const label = auto ? (s.mode === 'cpu' ? 'CPU' : 'Práctica') : 'Jugador ' + (player + 1)
  const device = pad ? icon('game') + pad : 'Teclado'
  const control = auto
    ? '<button class="opponent" data-rival aria-label="Cambiar rival">' + (touch ? '↻ Cambiar' : '↻ Cambiar · C / △ / Y') + '</button>'
    : s.ready[player]
      ? `<button class="locked" data-edit="${player}" aria-label="Cambiar elección de ${label}">✓ LISTO · CAMBIAR</button>`
      : touch && !player ? '<small>Táctil</small>' : `<small>${device} <kbd>${confirm}</kbd></small>`
  return `<section class="preview ${player ? 'blue' : 'red'}" aria-label="${label}">
    <div class="player-name">${pixel(label, 16)}${control}</div>
    <div class="profile" aria-live="polite" aria-atomic="true"></div>
  </section>`
}

function profile(s: Selection, player: number) {
  const fighter = s.picks[player]
  return `<div class="showcase">
      ${fighter ? portrait(fighter) : ''}
      <div class="plinth"></div>
      ${spritePreview(s, player)}
    </div>
    <div class="identity">
      ${fighter ? pixel(fighter.name, fighter.name.length > 12 ? 18 : 28) : pixel('Próximamente', 20)}
      <span>${fighter?.title ?? 'Hueco reservado'}</span>
    </div>
    ${
      fighter
        ? `<div class="ability">
        <strong><span>Pasiva</span>${fighter.passive}</strong>
        <p>${fighter.description.replaceAll(' %', '&nbsp;%')}</p>
      </div>`
        : ''
    }`
}

export function selectionMarkup(
  s: Selection,
  names: (string | undefined)[],
  confirm: string[],
  action: string,
  touch = false,
) {
  const rival = s.mode === 'cpu' ? 'CPU' : 'J2'
  const tiles = Array.from({ length: s.count }, (_, i) => {
    const fighter = s.fighters[i]
    const face = fighter
      ? portrait(fighter) +
        `<span class="tile-name">${fighter.id === 'juan' ? 'Juan' : fighter.id === 'emilio' ? 'El Palini' : fighter.name}</span>`
      : pixel('?', 34)
    return `<button class="slot" data-slot="${i}" aria-label="${fighter?.name ?? 'Hueco vacío ' + (i + 1)}" ${fighter ? '' : 'disabled'}>
      ${face}<strong class="tag tag0">J1</strong><strong class="tag tag1">${rival}</strong>
    </button>`
  }).join('')
  const swap = s.mode !== 'cpu' && names.some(Boolean)
  const turn = s.pointerPlayer
  return `<div class="lineup">
    ${preview(s, 0, names[0], confirm[0], touch)}
    <div class="picker">
      <div class="turn ${turn ? 'blue' : 'red'}" role="status">
        <strong>J${turn + 1}</strong> ${touch ? 'Toca un luchador para elegir' : 'Pasa el ratón y haz clic para elegir'}
      </div>
      <div class="roster" style="--columns:${columns}">${tiles}</div>
      ${action}
    </div>
    ${preview(s, 1, names[1], confirm[1], touch)}
  </div>
  ${swap ? '<button class="swap" data-swap><kbd>L1 / LB</kbd> Cambiar mandos de lado</button>' : ''}`
}

// Keep the buttons in place through pointer movement, including between pointerdown and click.
export function updateSelection(root: HTMLElement, s: Selection) {
  const picks = s.picks
  const tiles = root.querySelectorAll('.slot')
  const panels = root.querySelectorAll<HTMLElement>('.profile')
  s.positions.forEach((position, player) => {
    const marker = 'focus' + player
    const previous = root.querySelector('.slot.' + marker)
    if (previous !== tiles[position]) {
      previous?.classList.remove(marker)
      tiles[position].classList.add(marker)
    }
    // A mirror match can change J2's palette even when only J1 moved.
    const art = picks[player] ? palette(picks, player) : 'empty'
    const panel = panels[player]
    if (panel.dataset.art !== art) {
      panel.dataset.art = art
      panel.innerHTML = profile(s, player)
    }
  })
  root.querySelector<HTMLButtonElement>('.option')!.disabled = !s.available
}
