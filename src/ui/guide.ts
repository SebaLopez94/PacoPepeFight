import { comboButtons, styles } from '../combat/styles.ts'
import type { Button, Settings } from '../core/content.ts'
import { padLabels } from '../input/gamepads.ts'
import { touchLabels } from '../input/touch.ts'
import type { Match } from '../combat/combat.ts'
import { keyName } from '../core/preferences.ts'
import { escapeText } from '../render/lettering.ts'
import { layer } from './menu.ts'

type Labels = { settings: Settings; names: (string | undefined)[]; touch: boolean }
export function comboLabels(
  { settings, names, touch }: Labels,
  match: Match,
  i: number,
  route = match.players[i].style.route,
) {
  const pad = names[i],
    p = match.players[i]
  return route.map((k) => {
    if (touch && !i) {
      if (k === 'grab') return touchLabels.grab
      return comboButtons[k]!.map(
        (key) => touchLabels[key === 'right' && p.face < 0 ? 'left' : key],
      ).join('+')
    }
    if (pad && k === 'grab') return (pad === 'PlayStation' ? padLabels.play : padLabels.xbox).grab
    return comboButtons[k]!.map((key) => {
      if (key === 'right')
        return pad ? (p.face > 0 ? '→' : '←') : keyName(settings.keys[i][p.face > 0 ? 'right' : 'left'])
      if (!pad) return keyName(settings.keys[i][key])
      return (pad === 'PlayStation' ? padLabels.play : padLabels.xbox)[
        key as 'jab' | 'kick' | 'special' | 'punch' | 'heavy'
      ]
    }).join('+')
  })
}
export function guideScreen(
  labels: Labels,
  match: Match | undefined,
  advanced: boolean | 'defense',
  actions: string,
  footer: string,
) {
  const { settings, names, touch } = labels
  const paused = !!match
  const palms =
    paused && !match.fighters[0].sprites && match.fighters.some((f) => f.ability === 'patience')
  const mirror = palms && match.fighters.every((f) => f.ability === 'patience')
  const tips = paused
    ? match.fighters
        .map((f, i) => {
          const style = f.style ?? styles[f.rig]
          return (
            '<div class="combo-card" style="--accent:' +
            style.color +
            '"><strong>J' +
            (i + 1) +
            ' · ' +
            escapeText(f.name) +
            ' / ' +
            escapeText(style.name) +
            '</strong><div>' +
            comboLabels(labels, match, i)
              .map((x) => '<kbd>' + x + '</kbd>')
              .join(' › ') +
            '</div><span>' +
            style.detail +
            (!f.sprites && f.rig === 'seba'
              ? ' Atrás + ' +
                comboLabels(labels, match, i, ['slipper'])[0] +
                ' lanza la cara B, que acelera.'
              : '') +
            (!f.sprites && f.rig === 'lazaro'
              ? ' Atrás + ' +
                comboLabels(labels, match, i, ['slipper'])[0] +
                ' lanza el dron rasante. Salta o bloquea abajo.'
              : '') +
            '</span><small class="payoff">Remate con ' +
            style.label +
            ' <kbd>' +
            comboLabels(labels, match, i, [style.follow])[0] +
            '</kbd> · ' +
            style.hint +
            '</small><small>' +
            [f.moves.slipper, f.moves.ram, f.moves.upper, f.moves.super]
              .map((m) => escapeText(m.name))
              .join(' · ') +
            '</small></div>'
          )
        })
        .join('')
    : ''

  const line = (name: string, ...list: Button[]) =>
    '<span>' +
    name +
    '</span>' +
    settings.keys
      .map((map, i) => {
        const pad = names[i]
        if (list[0] === 'jab' && list[1] === 'kick') {
          if (touch && !i) return '<b><kbd>' + touchLabels.grab + '</kbd></b>'
          if (pad)
            return (
              '<b><kbd>' + (pad === 'PlayStation' ? padLabels.play : padLabels.xbox).grab + '</kbd></b>'
            )
        }
        const labels = list.map((a) => {
          const action =
            advanced === 'defense' && a === 'left'
              ? (match ? match.players[i].face < 0 : i === 1)
                ? 'right'
                : 'left'
              : !advanced && a === 'right' && i === 1
                ? 'left'
                : a
          if (touch && !i) return touchLabels[action]
          if (!pad) return keyName(map[action])
          if (action === 'left' || action === 'right' || action === 'up' || action === 'down')
            return keyName('Arrow' + action[0].toUpperCase() + action.slice(1))
          return (pad === 'PlayStation' ? padLabels.play : padLabels.xbox)[action]
        })
        return '<b>' + labels.map((label) => '<kbd>' + label + '</kbd>').join(' + ') + '</b>'
      })
      .join('')
  if (advanced) {
    const sequence = (name: string, ...keys: Button[]) => line(name, ...keys).replaceAll(' + ', ' → ')
    if (advanced === 'defense')
      return layer(
        'Defensa y choques',
        '<div class="panel guide techniques"><section><span>Acción</span><b class="red">J1</b><b class="blue">J2</b>' +
          line('Alta · saltos, ganchos y patadas fuertes', 'left') +
          line('Baja · barridos y drones rasantes', 'down', 'left') +
          sequence('Esquivar · dos toques atrás', 'left', 'left') +
          line('Agarrar o soltarse al primer contacto', 'jab', 'kick') +
          sequence('Amagar · fuerte y luego provocar', 'punch', 'taunt') +
          line('Choque de definitivas · pulsa en el centro', 'super') +
          '</section><p>Atrás cambia de lado con el rival. Suelta la guardia para recuperarla. Si se rompe, quedas expuesto.</p>' +
          '<p>La esquiva pierde contra bajos y definitivas. Puedes amagar también con patada fuerte, antes del impacto.</p>' +
          '<p>Los proyectiles a la misma altura se anulan. En un duelo de definitivas solo cuenta la primera pulsación.</p></div>' +
          actions,
        footer,
        'compact',
      )
    return layer(
      'Técnicas de combate',
      '<div class="panel guide techniques"><section><span>Movimiento</span><b class="red">J1</b><b class="blue">J2</b>' +
        sequence('Tras conectar el gancho · combo aéreo', 'jab', 'punch') +
        sequence('Patada fuerte a la pared y remate', 'heavy', 'jab') +
        line('Cancelar especial en curso · 25 %', 'taunt') +
        line('Rompecombos desde el 2.º golpe · 50 %', 'punch', 'heavy') +
        line('Mantén y suelta cuando el aro sea dorado', 'punch', 'heavy').replaceAll(' + ', ' / ') +
        line('Al caer · elige dirección o suelta', 'left', 'right').replaceAll(' + ', ' / ') +
        '</section><p>El gancho permite dos golpes extra. La pared permite uno tras una patada fuerte o embestida.</p>' +
        '<p>Para una contra perfecta, conecta un golpe normal en los tres últimos fotogramas de preparación del rival.</p>' +
        '<p>La carga da un 35 % más de daño. Las definitivas no se pueden cancelar.</p></div>' +
        actions,
      footer,
      'compact',
    )
  }
  return layer(
    'Cómo jugar',
    '<div class="panel guide' +
      (paused ? ' combat-guide' : '') +
      '"><section><span>Movimiento</span><b class="red">J1</b><b class="blue">J2</b>' +
      line(
        mirror ? 'Guantazo rápido / fuerte' : palms ? 'Puño / palma' : 'Puño rápido / fuerte',
        'jab',
        'punch',
      ).replaceAll(' + ', ' / ') +
      line(
        mirror ? 'Revés / manotazo' : palms ? 'Patada / revés de Juan' : 'Patada rápida / fuerte',
        'kick',
        'heavy',
      ).replaceAll(' + ', ' / ') +
      line(mirror ? 'A dos carrillos' : 'Agarre', 'jab', 'kick') +
      line(mirror ? 'La larga' : palms ? 'Proyectil / La larga' : 'Proyectil', 'special') +
      line('Embestida · hacia el rival', 'right', 'special') +
      line(mirror ? 'Palma ascendente · abajo' : 'Gancho · abajo', 'down', 'special') +
      line('Definitivo · energía al 100 %', 'super') +
      line('Provocar', 'taunt') +
      '</section><p class="small">Atrás bloquea alto. Abajo y atrás bloquea bajo. Doble toque para correr o esquivar.<br>' +
      (paused
        ? match.mode === 'training'
          ? 'Amarillo · siguiente botón. Azul · pulsado. Verde · golpe conectado. El + indica pulsación simultánea.'
          : 'Puedes adelantar dos golpes del combo. El + indica que debes pulsar los botones a la vez.'
        : 'Pausa durante la partida para ver los combos y efectos de ambos luchadores.') +
      '</p>' +
      (paused ? '<aside>' + tips + '</aside>' : '') +
      '</div>' +
      actions,
    footer,
    'compact',
  )
}
export function padGuide(names: (string | undefined)[], actions: string, footer: string) {
  const rows: [string, keyof typeof padLabels.play][] = [
    ['Puño rápido', 'jab'],
    ['Puño fuerte', 'punch'],
    ['Patada rápida', 'kick'],
    ['Patada fuerte', 'heavy'],
    ['Agarre', 'grab'],
    ['Especial', 'special'],
    ['Definitivo', 'super'],
    ['Provocar', 'taunt'],
    ['Pausa', 'pause'],
  ]
  const status = names.map((name, i) => 'J' + (i + 1) + ' · ' + (name ?? 'Teclado')).join('　 /　 ')
  return layer(
    'Mandos',
    `<div class="panel pad-table">
   <span class="gold">Acción</span><b class="blue">PlayStation</b><b style="color:#91e581">Xbox</b>
   <span>Movimiento</span><b>Cruceta o stick izq.</b><b>Cruceta o stick izq.</b>
   ${rows.map(([label, action]) => '<span>' + label + '</span><b>' + padLabels.play[action] + '</b><b>' + padLabels.xbox[action] + '</b>').join('')}
   <p class="gold">${status}</p>
   <p class="small">Pulsa un botón para activar cada mando.<br>En la selección, L1 / LB cambia de lado. El teclado sigue activo.</p>
 </div>` + actions,
    footer,
    'compact',
  )
}
