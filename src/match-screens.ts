import { loserLine, side } from './ringside.ts'
import { rules as R } from './content.ts'
import type { Mode, Settings } from './content.ts'
import { type Selection, selectionMarkup, spritePreview } from './roster.ts'
import type { Match } from './combat.ts'
import { keyName } from './preferences.ts'
import { pixel, escapeText } from './lettering.ts'
import type { GameStage } from './pack-schema.ts'
import { heading, layer } from './menu.ts'

export function selectScreen(
  draft: Selection,
  names: (string | undefined)[],
  settings: Settings,
  tactile: boolean,
  actions: string,
) {
  const mode = draft.mode
  const confirm = names.map((name, i) =>
    name ? (name === 'PlayStation' ? '×' : 'A') : keyName(settings.keys[i].jab),
  )
  const directions = settings.keys.map((map) =>
    [map.up, map.left, map.down, map.right].map(keyName).join(''),
  )
  const info = names.some(Boolean)
    ? 'CRUCETA · MOVER    × / A · ELEGIR    OPTIONS / MENÚ · CONFIRMAR'
    : (mode === 'versus' ? 'J1 · ' + directions[0] + '　 J2 · ' + directions[1] : 'FLECHAS · MOVER') +
      '　 INTRO · CONFIRMAR'
  const foot =
    '<footer><span>' +
    info +
    '</span><span class="right">' +
    (names.some(Boolean) ? '○ / B' : 'ESC') +
    ' · VOLVER</span></footer>'
  return layer(
    'Elige luchador',
    selectionMarkup(draft, names, confirm, actions, tactile),
    tactile ? '' : foot,
    'draft',
  )
}
export function fighters(draft: Selection, mode: Mode) {
  const cards = ['red', 'blue'].map(
    (color, i) =>
      '<div class="fighter ' +
      color +
      '">' +
      pixel(
        i === 0 ? 'Jugador 1' : mode === 'cpu' ? 'CPU' : mode === 'training' ? 'Práctica' : 'Jugador 2',
        16,
      ) +
      spritePreview(draft, i) +
      pixel(draft.picks[i].name, draft.picks[i].name.length > 12 ? 17 : 23) +
      '<small class="small">' +
      escapeText(draft.picks[i].title) +
      '</small>' +
      '</div>',
  )
  return '<div class="fighters">' + cards.join('<div class="versus">VS</div>') + '</div>'
}
export const stageLines = {
  bar: 'De noche salen los vecinos. El que palme paga hasta sus copas.',
  islantilla: 'Se pone el sol. El cabrón de la toalla sigue guardando sitio.',
  colombinas: 'Traca final. El que salga volando se lleva el peluche.',
  malpica: 'Dos temas y pa casa, dijeron. Está amaneciendo, cabrones.',
}
export function stageScreen(arenas: GameStage[], sources: Record<string, string>, footer: string) {
  const cards = arenas
    .map(
      (a, i) => `
    <button class="stage" data-id="${i}" aria-label="${escapeText(a.name)}">
      <img src="${sources[a.image]}" alt="">
      <span class="stage-no">0${i + 1}</span>
      <span class="stage-info">
        ${pixel(a.name, 16)}
        <span class="small">${escapeText(a.place)} · ${escapeText(a.time)}</span>
      </span>
    </button>`,
    )
    .join('')
  return layer(
    'Elige escenario',
    '<div class="stage-caption" aria-live="polite"></div><div class="stages">' + cards + '</div>',
    footer,
    'stage-picker',
  )
}
export function victoryScreen(match: Match, actions: string) {
  const w = match.winner,
    l = 1 - w
  const winner = match.fighters[w],
    loser = match.fighters[l]
  const quote =
    !winner.sprites && winner.rig === 'juan'
      ? match.players[w].angry
        ? '«¡Y AHORA TRAE LA CUENTA, COMPI!»'
        : 'Juan vuelve a la mesa. La croqueta sigue caliente.'
      : '«' + winner.win + '»'
  const excuse = escapeText(loserLine(match))
  const silent = !loser.sprites && loser.rig === 'juan' && !match.players[l].angry
  const name = (i: number) =>
    `<span class="${i ? 'blue' : 'red'}">${side(match, i)} · ${escapeText(match.fighters[i].name)}</span>`
  return `<div class="layer result" style="--champ:var(--${w ? 'blue' : 'red'})">
    <div class="champion">
      <div class="winner-art" style="background-image:var(--art-${winner.portrait})"></div>
      <strong>${side(match, w)} · ${escapeText(winner.name)}</strong>
      <p>${escapeText(quote)}</p>
    </div>
    <div class="verdict">
      ${heading('Victoria')}
      <div class="final-score">${name(0)}<b>${match.score.join(' – ')}</b>${name(1)}</div>
      <div class="excuse"><strong>La excusa de ${escapeText(loser.name)}</strong>
        <p>${silent ? excuse : '«' + excuse + '»'}</p>
      </div>
      ${actions}
    </div>
  </div>`
}
export function pauseQuip(match: Match, arena: GameStage) {
  if (match.mode === 'training') return 'Tranquilo, que aquí no cuenta.'
  if (match.clock <= 10 * R.hz) return 'Ahora sí que te interesa parar el reloj.'
  return {
    bar: '¿Quién ha pedío la cuenta en mitad de la pelea?',
    colombinas: 'La noria sigue cobrando por minuto.',
    malpica: '¿Quién ha parao la música? ¡Que estaba entrando el bajo!',
    islantilla: 'Un momento, que me entra arena en el mando.',
  }[arena.image]
}
