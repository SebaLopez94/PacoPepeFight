import { actions, buttons } from '../core/content.ts'
import { keyName, ranges } from '../core/preferences.ts'
import type { Settings } from '../core/content.ts'
import type { Choice } from './menu.ts'
import { option, layer } from './menu.ts'

export const settingNames = {
  sound: 'Volumen general',
  music: 'Música',
  effects: 'Efectos',
  seconds: 'Segundos por ronda',
  wins: 'Victorias necesarias',
  difficulty: 'Dificultad de CPU',
  shake: 'Sacudida de cámara',
  rumble: 'Vibración del mando',
  flashes: 'Destellos',
  crt: 'Filtro CRT',
}
export const keysIndex = Object.keys(settingNames).length + 1
export function settingsScreen(
  settings: Settings,
  footer: string,
  callbacks: {
    change: () => void
    pads: () => void
    keyboard: () => void
  },
) {
  const choices = (Object.keys(settingNames) as (keyof typeof settingNames)[]).map((key) =>
    option(settingNames[key], (dir) => {
      if (key === 'crt' || key === 'flashes' || key === 'shake' || key === 'rumble')
        settings[key] = !settings[key]
      else {
        const [lo, hi, step] = ranges[key]
        if (key === 'seconds') {
          const times = [30, 45, 60, 75, 90, 99, 120]
          const index = times.indexOf(settings.seconds)
          settings.seconds = times[(index + dir + times.length) % times.length]
        } else {
          const value = settings[key] + dir * step
          settings[key] =
            key === 'wins' || key === 'difficulty'
              ? value > hi
                ? lo
                : value < lo
                  ? hi
                  : value
              : Math.max(lo, Math.min(hi, value))
        }
        if (key === 'sound') settings.mute = false
      }
      callbacks.change()
    }),
  )
  choices.push(
    option('Mandos de PlayStation y Xbox', callbacks.pads),
    option('Configurar teclado', callbacks.keyboard),
  )
  const values = [
    settings.sound + ' %',
    settings.music + ' %',
    settings.effects + ' %',
    settings.seconds,
    settings.wins,
    ['Fácil', 'Normal', 'Difícil'][settings.difficulty],
    ...[settings.shake, settings.rumble, settings.flashes, settings.crt].map((b) => (b ? 'Sí' : 'No')),
  ]
  const html = layer(
    'Ajustes',
    '<div class="panel settings">' +
      choices
        .map(
          (o, i) =>
            '<button data-id="' +
            i +
            '" class="row">' +
            o.label +
            (i < values.length ? '<b>' + values[i] + '</b>' : ' →') +
            '</button>',
        )
        .join('') +
      '</div>',
    footer,
    'compact',
  )
  return { choices, html }
}
export function keyboardScreen(
  settings: Settings,
  cursor: number,
  capture: boolean,
  footer: string,
  onCapture: () => void,
  onReset: () => void,
) {
  const choices: Choice[] = []
  let rows =
    '<strong>Acción</strong><strong class="red">Jugador 1</strong><strong class="blue">Jugador 2</strong>'
  for (const a of actions) {
    rows += '<span>' + buttons[a] + '</span>'
    for (const i of [0, 1]) {
      const id = choices.length
      choices.push(option(a, onCapture))
      rows +=
        '<button class="binding" aria-label="Jugador ' +
        (i + 1) +
        ', ' +
        buttons[a] +
        ', ' +
        (capture && cursor === id ? 'Pulsa una tecla' : keyName(settings.keys[i][a])) +
        '" data-id="' +
        id +
        '">' +
        (capture && cursor === id ? 'PULSA TECLA' : keyName(settings.keys[i][a])) +
        '</button>'
    }
  }
  choices.push(option('Restaurar', onReset))
  rows +=
    '<button class="binding" style="grid-column:span 3" data-id="' +
    (choices.length - 1) +
    '">Restaurar teclas originales</button>'
  const html = layer('Controles', '<div class="panel bindings">' + rows + '</div>', footer, 'compact')
  return { choices, html }
}
export function assignKey(settings: Settings, cursor: number, code: string) {
  if (
    !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Numpad[0-9]|Space|Shift(Left|Right)|Comma|Period|Slash|Semicolon|Minus|Equal)$/.test(
      code,
    )
  ) {
    return false
  }
  const player = cursor % 2,
    action = actions[Math.floor(cursor / 2)]
  for (const map of settings.keys)
    for (const a of actions) {
      if (map[a] === code) map[a] = settings.keys[player][action]
    }
  settings.keys[player][action] = code
  return true
}
