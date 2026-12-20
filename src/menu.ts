import { padLabels } from './gamepads.ts'
import { pixel, icon } from './lettering.ts'

export type Page =
  | 'home'
  | 'modes'
  | 'online'
  | 'room'
  | 'select'
  | 'stage'
  | 'versus'
  | 'fight'
  | 'pause'
  | 'results'
  | 'settings'
  | 'keys'
  | 'pads'
  | 'guide'
  | 'credits'
export type Choice = { label: string; run: (dir: number) => void; icon?: string }
export const option = (label: string, run: Choice['run'], icon?: string) => ({ label, run, icon })
export function choiceButton(o: Choice, i: number, height = 19) {
  return `<button class="option" data-id="${i}" aria-label="${o.label}">
    <span class="pointer">${icon('play')}</span>${o.icon ? icon(o.icon) : ''}${pixel(o.label, height)}</button>`
}
export function menuButtons(items: Choice[], cls = 'center') {
  const buttons = items.map((o, i) => choiceButton(o, i, cls === 'home' ? 23 : 19)).join('')
  return `<div class="stack ${cls}">${buttons}</div>`
}
export function heading(label: string) {
  return '<h1>' + pixel(label, 32) + '</h1>'
}
const touchTips: Partial<Record<Page, string>> = {
  home: 'Gira el móvil para jugar en horizontal',
  modes: 'Para jugar dos en el mismo móvil, conecta un mando o teclado para J2',
  stage: 'Toca un escenario para luchar',
  settings: 'Toca a la izquierda o derecha para ajustar',
}
export function pageHints(
  page: Page,
  touch: boolean,
  names: (string | undefined)[],
  text = 'SELECCIONAR',
  extra = '',
) {
  if (touch) {
    const tip = touchTips[page]
    return tip ? '<footer>' + tip + '</footer>' : ''
  }
  const first = names.find(Boolean)
  if (first && page !== 'keys') {
    const face = first === 'PlayStation' ? padLabels.play : padLabels.xbox
    return (
      '<footer><span>' +
      icon('game') +
      ' MOVER</span><span><kbd>' +
      face.kick +
      '</kbd>' +
      text +
      '</span>' +
      (page === 'home' ? '' : '<span><kbd>' + face.heavy + '</kbd> VOLVER</span>') +
      '<span class="right">' +
      extra +
      '</span></footer>'
    )
  }
  const home = page === 'home',
    keys = page === 'keys'
  return (
    '<footer><span>' +
    (page === 'stage' ? '<kbd>←</kbd><kbd>→</kbd>' : '<kbd>↑</kbd><kbd>↓</kbd>') +
    (keys || page === 'settings' ? '<kbd>←</kbd><kbd>→</kbd>' : '') +
    ' MOVER</span>' +
    '<span><kbd>ENTER</kbd> ' +
    text +
    '</span>' +
    (home ? '' : '<span><kbd>ESC</kbd> VOLVER</span>') +
    '<span class="right">' +
    (home ? icon('game') + '1–2 JUGADORES' : extra) +
    '</span></footer>'
  )
}
export function layer(title: string, html: string, foot: string, style = '') {
  return '<div class="layer ' + style + '">' + heading(title) + html + '</div>' + foot
}
