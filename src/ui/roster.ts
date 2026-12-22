import { packScope } from '../packs/packs.ts'
import { arenas, palette, classicGame, classicRoster } from '../core/content.ts'
import type { Mode } from '../core/content.ts'
import { pixel, icon, escapeText } from '../render/lettering.ts'

const classicSlots = 12
export const roster = classicRoster
export type Direction = 'left' | 'right' | 'up' | 'down'
const wrap = (n: number, total: number) => (n + total) % total

export class Selection {
  readonly fighters: typeof roster
  readonly stages: typeof arenas
  readonly scope: string
  get columns() {
    return this.fighters.length > classicSlots ? 5 : 4
  }
  constructor(fighters = roster, stages = arenas, scope = packScope(classicGame)) {
    this.stages = stages
    this.scope = scope
    this.fighters = fighters
  }
  positions = [0, 0]
  touchSide = 0
  chosen = [false, false]
  chooseTouch(index: number) {
    if (!Number.isInteger(index) || !this.fighters[index]) return
    this.positions[this.touchSide] = index
    this.chosen[this.touchSide] = true
    if (!this.chosen[1 - this.touchSide]) this.touchSide = 1 - this.touchSide
  }
  ready = [false, false]
  mode: Mode = 'versus'
  reset(mode: Mode) {
    this.mode = mode
    this.touchSide = 0
    this.chosen = [false, false]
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
    if (
      player < 0 ||
      !Number.isInteger(index) ||
      !this.fighters[index] ||
      this.positions[player] === index
    )
      return false
    this.positions[player] = index
    return true
  }
  cycleOpponent() {
    if (this.mode !== 'versus') this.positions[1] = wrap(this.positions[1] + 1, this.fighters.length)
  }
  get count() {
    return Math.max(
      this.fighters[0]?.sprites ? 0 : classicSlots,
      Math.ceil(this.fighters.length / this.columns) * this.columns,
    )
  }
  get picks() {
    return this.positions.map((index) => this.fighters[index])
  }
  get available() {
    return this.positions.every((i) => !!this.fighters[i])
  }
  move(player: number, dir: Direction) {
    if (this.ready[player]) return
    const columns = this.columns
    const current = this.positions[player]
    const horizontal = dir === 'left' || dir === 'right'
    const delta = dir === 'left' || dir === 'up' ? -1 : 1
    if (this.fighters[0]?.sprites) {
      const row = current - (current % columns)
      const width = Math.min(columns, this.fighters.length - row)
      const height = Math.ceil((this.fighters.length - (current % columns)) / columns)
      this.positions[player] = horizontal
        ? row + wrap((current % columns) + delta, width)
        : (current % columns) + columns * wrap(Math.floor(current / columns) + delta, height)
      return
    }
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
  if (fighter?.sprites) return ''
  const fallback = s.fighters[0]
  const atlas = fighter ? palette(s.picks, player) : fallback.colors[0]
  return (
    'background-image:var(--art-' +
    atlas +
    ');background-size:300% ' +
    (fighter ?? fallback).rows * 100 +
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
  return `<span aria-hidden="true" class="portrait ${fighter.sprites ? 'custom' : fighter.rig}" style="background-image:var(--art-${fighter.portrait})"></span>`
}

function preview(s: Selection, player: number, pad: string | undefined, confirm: string) {
  const auto = player === 1 && s.mode !== 'versus'
  const label = auto ? (s.mode === 'cpu' ? 'CPU' : 'Práctica') : 'Jugador ' + (player + 1)
  const device = pad ? icon('game') + pad : 'Teclado'
  const control = auto
    ? '<button class="opponent" data-rival aria-label="Cambiar rival">' +
      '↻ Cambiar · C / △ / Y' +
      '</button>'
    : s.ready[player]
      ? `<button class="locked" data-edit="${player}" aria-label="Cambiar elección de ${label}">✓ LISTO · CAMBIAR</button>`
      : `<small>${device} <kbd>${confirm}</kbd></small>`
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
      <span>${escapeText(fighter?.title ?? 'Hueco reservado')}</span>
    </div>
    ${
      fighter
        ? `<div class="ability">
        <strong><span>Pasiva</span>${escapeText(fighter.passive)}</strong>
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
  const tiles = Array.from({ length: touch ? s.fighters.length : s.count }, (_, i) => {
    const fighter = s.fighters[i]
    const face = fighter
      ? portrait(fighter) + `<span class="tile-name">${escapeText(fighter.short ?? fighter.name)}</span>`
      : pixel('?', 34)
    return `<button class="slot" data-slot="${i}" aria-label="${escapeText(fighter?.name ?? 'Hueco vacío ' + (i + 1))}" ${fighter ? '' : 'disabled'}>
      ${face}<strong class="tag tag0">J1</strong><strong class="tag tag1">${rival}</strong>
    </button>`
  }).join('')
  if (touch) {
    const side = (i: number) => {
      const active = s.touchSide === i
      const f = s.picks[i]
      const label = s.mode === 'versus' ? 'J' + (i + 1) : i ? 'Rival' : 'Tú'
      return `<button class="pick-side ${i ? 'blue' : 'red'}" data-side="${i}" aria-pressed="${active}"
        aria-label="${i ? 'Cambiar rival' : 'Cambiar luchador'}">
        ${s.chosen[i] && f ? portrait(f) : '<span class="unknown">?</span>'}
        <span class="pick-label">${label}</span>
        ${s.chosen[i] ? '<span class="pick-edit">Cambiar</span>' : ''}
        <span class="pick-name">${s.chosen[i] && f ? escapeText(f.name) : 'Sin elegir'}</span>
      </button>`
    }
    const who = s.mode === 'versus' ? 'J' + (s.touchSide + 1) : s.touchSide ? 'Rival' : 'Tú'
    return `<div class="touch-draft">
      ${side(0)}
      <div class="picker">
        <div class="turn ${s.touchSide ? 'blue' : 'red'}" role="status">
          <strong>${who}</strong> ${s.chosen[s.touchSide] ? 'Toca otra cara para cambiar' : 'Toca un luchador'}
        </div>
        <div class="roster" style="--columns:${s.columns}">${tiles}</div>
        ${action}
      </div>
      ${side(1)}
    </div>`
  }
  const swap = s.mode !== 'cpu' && names.some(Boolean)
  const turn = s.pointerPlayer
  return `<div class="lineup">
    ${preview(s, 0, names[0], confirm[0])}
    <div class="picker">
      <div class="turn ${turn ? 'blue' : 'red'}" role="status">
        <strong>J${turn + 1}</strong> Pasa el ratón y haz clic para elegir
      </div>
      <div class="roster" style="--columns:${s.columns}">${tiles}</div>
      ${action}
    </div>
    ${preview(s, 1, names[1], confirm[1])}
  </div>
  ${swap ? '<button class="swap" data-swap><kbd>L1 / LB</kbd> Cambiar mandos de lado</button>' : ''}`
}

// Keep the buttons in place through pointer movement, including between pointerdown and click.
export function updateSelection(root: HTMLElement, s: Selection) {
  const picks = s.picks
  const tiles = root.querySelectorAll('.slot')
  const panels = root.querySelectorAll<HTMLElement>('.profile')
  if (root.querySelector('.touch-draft')) {
    tiles.forEach((tile, index) => {
      const selected = s.positions.map((position, i) => s.chosen[i] && position === index)
      selected.forEach((on, i) => tile.classList.toggle('focus' + i, on))
      tile.setAttribute('aria-pressed', String(selected.some(Boolean)))
    })
    root.querySelector<HTMLButtonElement>('.option')!.disabled = !s.available || !s.chosen.every(Boolean)
    return
  }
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
  tiles.forEach((tile, index) => {
    const selected = String(s.positions.includes(index))
    if (tile.getAttribute('aria-pressed') !== selected) tile.setAttribute('aria-pressed', selected)
  })
  root.querySelector<HTMLButtonElement>('.option')!.disabled = !s.available
}
