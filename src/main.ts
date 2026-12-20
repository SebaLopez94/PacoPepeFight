import { FightAnnouncements, menuAccent, rememberFocus } from './accessibility.ts'
import { loadGame, AssetStore } from './assets.ts'
import { FighterPreviews } from './previews.ts'
import { comboButtons, styles } from './styles.ts'
import { loserLine, side } from './ringside.ts'
import { actions, buttons, defaults, input, rules as R } from './content.ts'
import type { Button, Mode } from './content.ts'
import { Controllers, browserPads, padLabels } from './gamepads.ts'
import { TouchControls, touchLabels } from './touch.ts'
import { Selection, selectionMarkup, updateSelection, spritePreview } from './roster.ts'
import type { Direction } from './roster.ts'
import { Match } from './combat.ts'
import { Renderer } from './renderer.ts'
import { Sound } from './audio.ts'
import { readSettings, saveSettings, keyName, ranges } from './preferences.ts'
import { pixel, logo, icon, configureBrand, escapeText } from './lettering.ts'
import { Session } from './online.ts'
import { cleanCode, entrance, meter, room, roomCode } from './lobby.ts'
import { encode } from './rollback.ts'
import { FixedClock, FrameMeter } from './timing.ts'

const pads = new Controllers()
const el = (id: string) => document.getElementById(id)!
const game = el('game'),
  screen = el('screen'),
  tools = el('tools')
const announcements = new FightAnnouncements(el('fight-status'))
const pack = await loadGame()
const arenas = pack.stages
const sources = pack.sources
const store = new AssetStore(pack)
const previews = new FighterPreviews()
const images = store.images
document.title = pack.title
game.setAttribute('aria-label', pack.title)
game.style.setProperty('--gold', menuAccent(pack.accent))
const custom = !!pack.fighters[0].sprites
if (custom) {
  game.classList.add('custom-game')
  configureBrand(pack.title, sources.logo)
}
const settings = readSettings(),
  audio = new Sound(settings)
const tactile =
  matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches)
const touch = tactile ? new TouchControls(el('touch'), back) : undefined
document.body.classList.toggle('tactile', tactile)
const draft = new Selection(pack.fighters, arenas, pack.scope)
if (touch) el('assets').remove()
await store.preload()
const view = new Renderer(el('world') as HTMLCanvasElement, images, settings)
view.arena = custom ? arenas[0] : (arenas[1] ?? arenas[0])
const frameMeter = new FrameMeter()
const stats = el('frame-stats')
let showStats = false
let preparing: ReturnType<Renderer['prepare']> | undefined
type Page =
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
type Choice = { label: string; run: (dir: number) => void; icon?: string }
let page: Page = 'home',
  cursor = 0,
  mode: Mode = 'versus',
  choices: Choice[] = [],
  match: Match
let session: Session | undefined
let invitation = cleanCode(
  new URLSearchParams(location.hash.slice(1)).get('sala') ||
    new URLSearchParams(location.search).get('sala') ||
    '',
)
let roomError = ''
let exitUntil = 0
let stalledSince = 0
const web = location.protocol === 'https:' || location.protocol === 'http:'
let capture = false,
  versusTime = 0,
  noticeTimer = 0
let advanced = false
let guideReturn: Page = 'modes',
  settingsReturn: Page = 'home'
const held = new Set<string>(),
  pressed = new Set<string>()
function notify(text: string) {
  el('notice').textContent = text
  clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => (el('notice').textContent = ''), 2000)
}
function updateTools() {
  game.classList.toggle('crt', settings.crt)
  audio.sync()
  const tool = (id: string, title: string, symbol: string) =>
    '<button data-tool="' +
    id +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '">' +
    icon(symbol) +
    '</button>'
  const count = pads.names().filter(Boolean).length
  const badge =
    count && ['home', 'modes', 'pause'].includes(page)
      ? '<button class="pad-status" data-tool="pads" aria-label="Ver mandos">' +
        icon('game') +
        ' × ' +
        count +
        '</button>'
      : ''
  const restore = rememberFocus(tools)
  tools.innerHTML =
    page === 'fight'
      ? ''
      : badge +
        tool('sound', settings.mute ? 'Activar sonido' : 'Silenciar', settings.mute ? 'mute' : 'sound') +
        (document.fullscreenEnabled || !touch ? tool('full', 'Pantalla completa', 'full') : '')
  restore?.()
}
function persist() {
  if (!saveSettings(settings)) notify('Ajustes solo para esta sesión')
  updateTools()
}
tools.onclick = async (e) => {
  const name = (e.target as Element).closest('button')?.dataset.tool
  if (name === 'pads') {
    padsReturn = page
    go('pads')
    return
  }
  if (name === 'sound') {
    settings.mute = !settings.mute
    persist()
    audio.play('ok')
  }
  if (name === 'full') {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify(touch ? 'Pantalla completa no disponible' : 'Usa F11 para pantalla completa')
    }
  }
}
function go(next: Page, index = 0) {
  stats.hidden = next !== 'fight' || !showStats
  if (next === 'fight') {
    frameMeter.reset()
    stats.textContent = ''
  }
  hoveredSlot = undefined
  if (next === 'select') {
    if (page === 'modes') draft.reset(mode)
    else draft.resetReady()
    if (mode === 'cpu') pads.preferFirst()
  }
  pads.clear()
  refreshHints()
  el('notice').textContent = ''
  if (next !== 'fight') announcements.clear()
  page = next
  if (touch) {
    touch.show(next === 'fight', !!session)
    resize()
  }
  cursor = next === 'stage' ? arenas.indexOf(view.arena) : index
  capture = false
  held.clear()
  pressed.clear()
  if (next === 'stage' || next === 'versus') store.select(draft.picks)
  if (next === 'versus') {
    versusTime = performance.now()
    preparing = view.prepare(draft.picks)
  } else preparing = undefined
  render()
}
function back() {
  if (session) {
    if ((page === 'fight' || page === 'versus') && performance.now() > exitUntil) {
      exitUntil = performance.now() + 2000
      notify('Pulsa otra vez para abandonar la partida')
      return
    }
    leave()
    return
  }
  if (capture) {
    capture = false
    render()
    return
  }
  switch (page) {
    case 'online':
      roomError = invitation = ''
      go('modes', 3)
      break
    case 'modes':
      go('home')
      break
    case 'settings':
      go(settingsReturn, settingsReturn === 'pause' ? 2 : 1)
      break
    case 'pads':
      go(padsReturn, padsReturn === 'settings' ? keysIndex - 1 : 0)
      break
    case 'keys':
      go('settings', keysIndex)
      break
    case 'credits':
      go('home', 2)
      break
    case 'select':
      if (draft.unlock(0) || draft.unlock(1)) {
        render()
        break
      }
      go('modes', ['versus', 'cpu', 'training'].indexOf(mode))
      break
    case 'stage':
      go('select')
      break
    case 'versus':
      go('stage')
      break
    case 'fight':
      go('pause')
      break
    case 'pause':
      go('fight')
      break
    case 'guide':
      if (advanced) {
        advanced = false
        go('guide', 1)
        break
      }
      go(guideReturn, guideReturn === 'pause' ? 1 : -1)
      break
    case 'results':
      go('home')
      break
    default:
      return
  }
  audio.play('back')
}
function start() {
  match = session?.game?.match ?? new Match(mode, structuredClone(settings), draft.picks)
  store.select(match.fighters)
  view.reset()
  go('fight')
}
function select(index: number) {
  const n = choices.length
  if (!n) return
  cursor = ((index % n) + n) % n
  if (page === 'stage') {
    view.arena = arenas[cursor]
    const caption = screen.querySelector<HTMLElement>('.stage-caption')!
    caption.innerHTML =
      pixel(view.arena.name, 30) +
      '<span>' +
      escapeText(view.arena.line ?? stageLines[view.arena.image]) +
      '</span>'
    screen
      .querySelectorAll<HTMLElement>('.stage')
      .forEach((card, i) => card.setAttribute('aria-pressed', String(i === cursor)))
  }
  screen
    .querySelectorAll('[data-id]')
    .forEach((node) =>
      node.classList.toggle('selected', Number((node as HTMLElement).dataset.id) === cursor),
    )
}
function run(dir = 1) {
  audio.play('ok')
  choices[cursor]?.run(dir)
}
const option = (label: string, run: Choice['run'], icon?: string) => ({ label, run, icon })
const changeFighters = option('Cambiar personajes', () => go('select'))
function choiceButton(o: Choice, i: number, height = 19) {
  return `<button class="option" data-id="${i}" aria-label="${o.label}">
    <span class="pointer">${icon('play')}</span>${o.icon ? icon(o.icon) : ''}${pixel(o.label, height)}</button>`
}
function menu(items: Choice[], cls = 'center') {
  choices = items
  const buttons = items.map((o, i) => choiceButton(o, i, cls === 'home' ? 23 : 19)).join('')
  return `<div class="stack ${cls}">${buttons}</div>`
}
function heading(label: string) {
  return '<h1>' + pixel(label, 32) + '</h1>'
}
const touchTips: Partial<Record<Page, string>> = {
  home: 'Gira el móvil para jugar en horizontal',
  modes: 'Para jugar dos en el mismo móvil, conecta un mando o teclado para J2',
  stage: 'Toca un escenario para luchar',
  settings: 'Toca a la izquierda o derecha para ajustar',
}
function hints(text = 'SELECCIONAR', extra = '') {
  if (touch) {
    const tip = touchTips[page]
    return tip ? '<footer>' + tip + '</footer>' : ''
  }
  const first = pads.names().find(Boolean)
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
function layer(title: string, html: string, foot = hints(), style = '') {
  return '<div class="layer ' + style + '">' + heading(title) + html + '</div>' + foot
}
const settingNames = {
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
let padsReturn: Page = 'settings'
const keysIndex = Object.keys(settingNames).length + 1
function padGuide() {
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
  const status = pads
    .names()
    .map((name, i) => 'J' + (i + 1) + ' · ' + (name ?? 'Teclado'))
    .join('　 /　 ')
  return layer(
    'Mandos',
    `<div class="panel pad-table">
   <span class="gold">Acción</span><b class="blue">PlayStation</b><b style="color:#91e581">Xbox</b>
   <span>Movimiento</span><b>Cruceta o stick izq.</b><b>Cruceta o stick izq.</b>
   ${rows.map(([label, action]) => '<span>' + label + '</span><b>' + padLabels.play[action] + '</b><b>' + padLabels.xbox[action] + '</b>').join('')}
   <p class="gold">${status}</p>
   <p class="small">Pulsa un botón para activar cada mando.<br>En la selección, L1 / LB cambia de lado. El teclado sigue activo.</p>
 </div>` + menu([option('Volver', back)]),
    hints(),
    'compact',
  )
}
function swapPads() {
  if (mode === 'cpu' || !pads.names().some(Boolean)) return
  pads.swap()
  draft.resetReady()
  audio.play('move')
  render()
}
function lockPick(player: number) {
  if (!draft.lock(player)) {
    notify('Este hueco está vacío')
    return
  }
  audio.play('ok')
  if (draft.ready.every(Boolean)) go('stage')
  else render()
}
function confirmPicks() {
  if (draft.available) go('stage')
  else notify('Elige un luchador disponible')
}
function selectScreen() {
  const names = pads.names()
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
    selectionMarkup(draft, names, confirm, menu([option('Confirmar', confirmPicks)]), tactile),
    touch ? '' : foot,
    'draft',
  )
}
function movePick(player: number, direction: Direction) {
  if (mode !== 'versus') player = 0
  if (draft.ready[player]) return
  screen.querySelector<HTMLElement>('button:focus')?.blur()
  hoveredSlot = undefined
  draft.move(player, direction)
  refreshPicks()
}
function cycleOpponent() {
  draft.cycleOpponent()
  refreshPicks()
}
function refreshPicks() {
  el('notice').textContent = ''
  audio.play('move')
  updateSelection(screen, draft)
  previews.bind(screen, draft.picks)
  if (custom) store.select(draft.picks)
}
function draftKey(code: string) {
  if (code === 'KeyC' && mode !== 'versus') {
    cycleOpponent()
    return true
  }
  const directions: Direction[] = ['left', 'right', 'up', 'down']
  for (const [i, map] of settings.keys.entries()) {
    const direction = directions.find((k) => map[k] === code)
    if (direction) {
      movePick(i, direction)
      return true
    }
    if (code === map.jab) {
      lockPick(mode === 'versus' ? i : 0)
      return true
    }
    if (code === map.heavy && draft.unlock(i)) {
      render()
      return true
    }
  }
  return false
}
function pollPads() {
  const { edges, lost, joined } = pads.poll(browserPads())
  if (lost.length || joined.length) {
    if (mode === 'cpu' || session) pads.preferFirst()
    else if (touch && mode === 'versus' && joined.length && !pads.names()[1]) pads.swap()
    const disconnected = lost.find((i) => mode !== 'cpu' || i === 0)
    if (!session && disconnected !== undefined && (page === 'fight' || page === 'versus')) {
      go(page === 'fight' ? 'pause' : 'stage')
      notify('Mando de J' + (disconnected + 1) + ' desconectado')
      return
    }
    if (page !== 'fight' && page !== 'online') render()
    refreshHints()
  }
  if (!document.hasFocus() || document.hidden) {
    pads.clear()
    return
  }
  if (edges.length) audio.unlock()
  if (page === 'fight') {
    if (edges.some((e) => e.command === 'pause')) back()
    return
  }
  pads.clear()
  const original = page
  for (const { player, command } of edges) {
    if (page !== original) break
    if (page === 'room' && session) {
      if (command === 'kick' || command === 'pause') run()
      if (command === 'heavy') back()
      if (command === 'left' || command === 'right') changeFighter(command === 'left' ? -1 : 1)
      if (command === 'up' || command === 'down') session.map(command === 'up' ? -1 : 1)
      continue
    }
    const owner = mode === 'versus' ? player : 0
    if (command === 'heavy') {
      if (page === 'select' && draft.unlock(owner)) render()
      else back()
      break
    }
    if (capture) continue
    if (command === 'pause') {
      if (page === 'pause' || page === 'select' || page === 'versus') run()
      break
    }
    if (command === 'kick') {
      if (page === 'select' && mode === 'versus') lockPick(owner)
      else run()
      continue
    }
    if (page === 'select' && mode !== 'versus' && command === 'punch') {
      cycleOpponent()
      break
    }
    if (page === 'select' && command === 'taunt') {
      swapPads()
      break
    }
    if (command === 'left' || command === 'right' || command === 'up' || command === 'down') {
      if (page === 'select') movePick(owner, command)
      else
        navigate(
          command === 'left' || command === 'right',
          command === 'left' || command === 'up' ? -1 : 1,
        )
    }
  }
}

function options() {
  choices = (Object.keys(settingNames) as (keyof typeof settingNames)[]).map((key) =>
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
      persist()
      render()
    }),
  )
  choices.push(
    option('Mandos de PlayStation y Xbox', () => {
      padsReturn = 'settings'
      go('pads')
    }),
  )
  choices.push(option('Configurar teclado', () => go('keys')))
  const values = [
    settings.sound + ' %',
    settings.music + ' %',
    settings.effects + ' %',
    settings.seconds,
    settings.wins,
    ['Fácil', 'Normal', 'Difícil'][settings.difficulty],
    ...[settings.shake, settings.rumble, settings.flashes, settings.crt].map((b) => (b ? 'Sí' : 'No')),
  ]
  return layer(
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
    hints(
      'CAMBIAR',
      settingsReturn === 'pause' ? 'Reglas desde la próxima partida' : 'Guardado automático',
    ),
    'compact',
  )
}
function bindings() {
  choices = []
  let rows =
    '<strong>Acción</strong><strong class="red">Jugador 1</strong><strong class="blue">Jugador 2</strong>'
  for (const a of actions) {
    rows += '<span>' + buttons[a] + '</span>'
    for (const i of [0, 1]) {
      const id = choices.length
      choices.push(
        option(a, () => {
          capture = true
          render()
        }),
      )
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
  choices.push(
    option('Restaurar', () => {
      settings.keys = defaults().keys
      persist()
      render()
    }),
  )
  rows +=
    '<button class="binding" style="grid-column:span 3" data-id="' +
    (choices.length - 1) +
    '">Restaurar teclas originales</button>'
  return layer(
    'Controles',
    '<div class="panel bindings">' + rows + '</div>',
    hints('ASIGNAR', 'Pulsa varias teclas para probarlas'),
    'compact',
  )
}
function rebind(code: string) {
  if (
    !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Numpad[0-9]|Space|Shift(Left|Right)|Comma|Period|Slash|Semicolon|Minus|Equal)$/.test(
      code,
    )
  ) {
    notify('Tecla reservada. Prueba otra.')
    return
  }
  const player = cursor % 2,
    action = actions[Math.floor(cursor / 2)]
  for (const map of settings.keys)
    for (const a of actions) {
      if (map[a] === code) map[a] = settings.keys[player][action]
    }
  settings.keys[player][action] = code
  capture = false
  persist()
  render()
}
const hintFaces = [0, 0]
function actionKey(i: number, action: 'taunt' | 'super') {
  if (touch && i === 0) return touchLabels[action]
  const pad = pads.names()[i]
  return pad
    ? (pad === 'PlayStation' ? padLabels.play : padLabels.xbox)[action]
    : keyName(settings.keys[i][action])
}
function refreshHints() {
  view.superKeys = [0, 1].map((i) =>
    session ? (i === session.peer.seat ? actionKey(0, 'super') : '') : actionKey(i, 'super'),
  )
  view.pauseHint = session || touch ? '' : pads.names().some(Boolean) ? 'ESC / START' : 'ESC'
  hintFaces.fill(0)
}
function comboKeys(i: number, route = match.players[i].style.route) {
  const pad = pads.names()[i],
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
function guide() {
  const paused = guideReturn === 'pause'
  const palms = !custom && paused && match.fighters.some((f) => f.ability === 'patience')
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
            comboKeys(i)
              .map((x) => '<kbd>' + x + '</kbd>')
              .join(' › ') +
            '</div><span>' +
            style.detail +
            (!f.sprites && f.rig === 'seba'
              ? ' Atrás + ' + comboKeys(i, ['slipper'])[0] + ' lanza la cara B, que acelera.'
              : '') +
            (!f.sprites && f.rig === 'lazaro'
              ? ' Atrás + ' + comboKeys(i, ['slipper'])[0] + ' lanza el dron rasante. Salta o bloquea.'
              : '') +
            '</span><small class="payoff">Remate con ' +
            style.label +
            ' <kbd>' +
            comboKeys(i, [style.follow])[0] +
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
        const pad = pads.names()[i]
        if (touch && !i && list[0] === 'jab' && list[1] === 'kick')
          return '<b><kbd>' + touchLabels.grab + '</kbd></b>'
        const labels = list.map((a) => {
          const action = !advanced && a === 'right' && i === 1 ? 'left' : a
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
        menu([option('Volver', back)]),
      hints(),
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
      '</section><p class="small">Mantén la dirección contraria al rival para bloquear. Doble toque para correr.<br>' +
      (paused
        ? mode === 'training'
          ? 'Amarillo · siguiente botón. Azul · pulsado. Verde · golpe conectado. El + indica pulsación simultánea.'
          : 'Puedes adelantar dos golpes del combo. El + indica que debes pulsar los botones a la vez.'
        : 'Pausa durante la partida para ver los combos y efectos de ambos luchadores.') +
      '</p>' +
      (paused ? '<aside>' + tips + '</aside>' : '') +
      '</div>' +
      menu(
        [
          option('Volver', back),
          option('Técnicas de combate', () => {
            advanced = true
            go('guide')
          }),
        ],
        'guide-actions',
      ),
    hints(),
    'compact',
  )
}
function fighters() {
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
const stageLines = {
  bar: 'De noche salen los vecinos. El que palme paga hasta sus copas.',
  islantilla: 'Se pone el sol. El cabrón de la toalla sigue guardando sitio.',
  colombinas: 'Traca final. El que salga volando se lleva el peluche.',
  malpica: 'Dos temas y pa casa, dijeron. Está amaneciendo, cabrones.',
}
function stages() {
  choices = arenas.map((a) => option(a.name, () => go('versus')))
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
    hints('¡A LUCHAR!', 'HUELVA · ESPAÑA'),
    'stage-picker',
  )
}
function resultScreen() {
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
  const actions = session
    ? menu([
        option(
          session.voted ? 'Esperando rival' : session.challenged ? 'Aceptar revancha' : 'Revancha',
          () => session?.rematch(),
        ),
        ...(session.voted ? [] : [option('Volver a la sala', () => session?.lobby())]),
        option('Salir de la sala', () => leave()),
      ])
    : menu([option('Revancha', start), changeFighters, option('Menú principal', () => go('home'))])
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
function pauseQuip() {
  if (mode === 'training') return 'Tranquilo, que aquí no cuenta.'
  if (match.clock <= 10 * R.hz) return 'Ahora sí que te interesa parar el reloj.'
  return {
    bar: '¿Quién ha pedío la cuenta en mitad de la pelea?',
    colombinas: 'La noria sigue cobrando por minuto.',
    malpica: '¿Quién ha parao la música? ¡Que estaba entrando el bajo!',
    islantilla: 'Un momento, que me entra arena en el mando.',
  }[view.arena.image]
}
function onlineScreen() {
  if (!web || !window.WebSocket)
    return layer(
      'Jugar online',
      '<p>' +
        (!web
          ? 'Abre la versión web para jugar con un colega.'
          : 'Usa un navegador compatible con WebSocket.') +
        '</p>' +
        (!web && !custom
          ? '<a class="gold" href="https://pacopepefight.vercel.app/">pacopepefight.vercel.app</a>'
          : '') +
        menu([option('Volver', back)]),
    )
  choices = [
    option('Crear sala', () => connect('')),
    option('Unirse a sala', () => {
      const field = el('room-code') as HTMLInputElement
      const id = cleanCode(field.value)
      if (!roomCode.test(id)) {
        notify('Introduce los ocho caracteres de la sala')
        field.focus()
        return
      }
      connect(id)
    }),
  ]
  return layer(
    'Jugar online',
    entrance(
      choiceButton(choices[0], 0),
      choiceButton(choices[1], 1),
      invitation,
      roomError,
      custom ? draft.fighters.slice(0, 2).map((f) => f.portrait) : undefined,
    ),
    hints('ELEGIR', 'SOLO ENTRE COLEGAS'),
    'net',
  )
}
function roomScreen(s: Session) {
  const action =
    s.ready && !s.locked
      ? menu([option('Estoy listo', () => s.lock())])
      : '<div class="net-wait">' +
        pixel(
          s.locked ? 'Esperando rival' : s.peer.waiting ? 'Invita a un colega' : 'Conectando...',
          16,
        ) +
        '</div>'
  const foot =
    '<footer><span>← → LUCHADOR</span>' +
    (s.peer.seat === 0 ? '<span>↑ ↓ MAPA</span>' : '') +
    '<span>INTRO / ' +
    (pads.names()[0] === 'PlayStation' ? '✕' : 'A') +
    ' · LISTO</span><span class="right">CONTROLES J1 &nbsp; · &nbsp; ESC SALIR</span></footer>'
  return layer(
    'Sala privada',
    room(s.peer, draft, s.stage, sources, s.rules.seconds, s.rules.wins, action),
    touch ? '' : foot,
    'net',
  )
}
function leave(error = '') {
  const prev = session
  session = undefined
  prev?.peer.close()
  exitUntil = stalledSince = 0
  invitation = error && prev?.peer.seat === 1 && !prev.peer.online ? prev.peer.id : ''
  roomError = error
  go('online', invitation ? 1 : 0)
}
function connect(id: string) {
  if (session) return
  mode = 'versus'
  pads.preferFirst()
  try {
    const active: Session = new Session(id, draft, arenas.indexOf(view.arena), settings, {
      error: (reason) => {
        if (session === active) leave(reason)
      },
      lobby: () => go('room'),
      update: () => {
        if (session !== active) return
        view.arena = arenas[active.stage]
        render()
      },
      launch: () => {
        view.arena = arenas[active.stage]
        exitUntil = stalledSince = 0
        go('versus')
      },
      results: () => go('results'),
    })
    session = active
    go('room')
    void active.peer.connect()
  } catch {
    leave('El navegador no ha podido abrir la conexión al servidor.')
  }
}
function changeFighter(delta: number) {
  if (!session) return
  const count = draft.fighters.length
  session.pick((draft.positions[session.peer.seat] + delta + count) % count)
}
async function copyInvite() {
  if (!session?.peer.waiting) return
  const url = new URL(location.pathname + location.search, location.origin)
  url.hash = 'sala=' + session.peer.id
  try {
    await navigator.clipboard.writeText(url.href)
    notify('¡Enlace copiado! Pásaselo a tu colega.')
  } catch {
    const code = document.getElementById('invite')
    if (code) window.getSelection()?.selectAllChildren(code)
    notify(touch ? 'Mantén pulsado el código para copiarlo' : 'Copia el código de sala con Ctrl + C')
  }
}
function pageHtml() {
  const choose = (m: Mode) => {
    mode = m
    if (touch && m === 'versus' && pads.names()[0] && !pads.names()[1]) pads.swap()
    go('select')
  }
  const showGuide = () => {
    advanced = false
    guideReturn = page
    go('guide')
  }
  const showSettings = () => {
    settingsReturn = page
    go('settings')
  }
  switch (page) {
    case 'home':
      return (
        logo() +
        menu(
          [
            option('Jugar', () => go('modes'), 'game'),
            option('Ajustes', showSettings, 'gear'),
            option('Créditos', () => go('credits'), 'cup'),
          ],
          'home',
        ) +
        hints()
      )
    case 'modes':
      return layer(
        'Modo de juego',
        menu([
          option('Dos jugadores', () => choose('versus')),
          option('Contra CPU', () => choose('cpu')),
          option('Entrenamiento', () => choose('training')),
          ...(pack.online ? [option('Jugar online', () => go('online'))] : []),
          option('Cómo jugar', showGuide),
        ]),
      )
    case 'online':
      return onlineScreen()
    case 'room':
      return roomScreen(session!)
    case 'select':
      return selectScreen()
    case 'pads':
      return padGuide()
    case 'stage':
      return stages()
    case 'versus':
      choices = session ? [] : [option('Saltar', start)]
      return layer(
        view.arena.name,
        fighters() + '<p class="banter">«' + escapeText(draft.picks[0].intro) + '»</p>',
        '',
      )
    case 'fight':
      return session
        ? `<div class="net-hud">${meter(session.peer)}
        ${touch ? '' : '<button class="net-exit" data-leave>Esc · Salir</button>'}
        <span class="net-stall" role="status"></span></div>`
        : ''
    case 'pause':
      return layer(
        'Pausa',
        '<p class="pause-quip">' +
          pauseQuip() +
          '</p>' +
          menu([
            option('Continuar', () => go('fight')),
            option('Cómo jugar', showGuide),
            option('Ajustes', showSettings),
            option('Reiniciar', start),
            changeFighters,
            option('Menú principal', () => go('home')),
          ]),
        hints(
          'SELECCIONAR',
          'PROVOCAR · J1 <kbd>' +
            actionKey(0, 'taunt') +
            '</kbd>' +
            (mode === 'cpu' ? '' : ' J2 <kbd>' + actionKey(1, 'taunt') + '</kbd>'),
        ),
        'timeout-menu',
      )
    case 'settings':
      return options()
    case 'keys':
      return bindings()
    case 'guide':
      return guide()
    case 'credits':
      return layer(
        'Créditos',
        '<div class="panel"><h2 class="gold">' +
          pixel(pack.title, 24) +
          '</h2><br>Luchadores · ' +
          draft.fighters.map((f) => escapeText(f.name)).join(' · ') +
          '<br>Escenarios · ' +
          arenas.map((a) => escapeText(a.name)).join(' · ') +
          '<br><br><span class="small">Dedicado a los amigos que siempre piden la revancha.</span><br><span class="gold">' +
          escapeText(pack.title) +
          ' · v' +
          game.dataset.version +
          '</span></div>' +
          menu([option('Volver', back)]),
      )
    case 'results':
      return resultScreen()
  }
}
function render() {
  const changed = screen.dataset.page !== page
  if (changed && page === 'results') view.resultsBackdrop()
  screen.dataset.page = page
  const restore = changed ? undefined : rememberFocus(screen)
  choices = []
  screen.innerHTML =
    pageHtml() +
    (page === 'home' || page === 'fight'
      ? ''
      : '<button class="back" aria-label="Volver">' + icon('back') + '</button>')
  if (page === 'select') {
    if (custom) store.select(draft.picks)
    updateSelection(screen, draft)
  }
  if (page === 'select' || page === 'versus') previews.bind(screen, draft.picks)
  else previews.clear()
  if (!changed) screen.querySelector<HTMLElement>('.layer')?.classList.add('steady')
  select(cursor)
  restore?.()
  updateTools()
}
// Do not hand a stationary cursor to J2 when a click locks J1.
let hoveredSlot: number | undefined
screen.onpointerleave = () => {
  hoveredSlot = undefined
}
screen.onpointermove = (e) => {
  if (capture) return
  if (page === 'select' && e.pointerType !== 'touch') {
    const tile = (e.target as Element).closest<HTMLButtonElement>('[data-slot]:enabled')
    const index = tile ? Number(tile.dataset.slot) : undefined
    if (index === hoveredSlot) return
    hoveredSlot = index
    if (index !== undefined && draft.pointAt(index)) refreshPicks()
    return
  }
  const b = (e.target as Element).closest<HTMLElement>('[data-id]')
  if (b && Number(b.dataset.id) !== cursor) {
    select(Number(b.dataset.id))
    audio.play('move')
  }
}
screen.onclick = (e) => {
  const element = e.target as Element
  if (element.closest('[data-copy]')) return void copyInvite()
  if (element.closest('[data-leave]')) return back()
  if (session && page === 'room') {
    const pick = element.closest<HTMLElement>('[data-pick]')
    if (pick) return session.pick(Number(pick.dataset.pick))
    const map = element.closest<HTMLElement>('[data-map]')
    if (map) return session.map(Number(map.dataset.map))
  }
  if (element.closest('[data-swap]')) {
    swapPads()
    return
  }
  if (element.closest('[data-rival]')) {
    cycleOpponent()
    return
  }
  const edit = element.closest<HTMLElement>('[data-edit]')
  if (edit && draft.unlock(Number(edit.dataset.edit))) {
    render()
    return
  }
  const tile = element.closest<HTMLButtonElement>('[data-slot]:enabled')
  if (tile) {
    draft.pointAt(Number(tile.dataset.slot))
    lockPick(draft.pointerPlayer)
    return
  }
  if (element.closest('.back')) {
    back()
    return
  }
  if (capture) return
  const b = element.closest<HTMLElement>('[data-id]')
  if (b) {
    select(Number(b.dataset.id))
    const r = b.getBoundingClientRect()
    run(e.detail > 0 && e.clientX < r.left + r.width * 0.68 && b.classList.contains('row') ? -1 : 1)
  }
}
function highlight() {
  if (page !== 'keys' || capture) return
  screen.querySelectorAll<HTMLElement>('.binding').forEach((el, i) => {
    el.classList.toggle('pressed', held.has(settings.keys[i % 2][actions[Math.floor(i / 2)]]))
  })
}
window.addEventListener('pointerdown', () => audio.unlock())
if (touch) window.addEventListener('pointerup', () => audio.unlock())
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.code === 'F11') return
  audio.unlock()
  if (
    e.code === 'Tab' ||
    e.isComposing ||
    (!capture && /^F\d+$/.test(e.code) && !['F2', 'F3'].includes(e.code))
  )
    return
  if (page === 'online' && e.target instanceof HTMLInputElement && e.code !== 'Escape') {
    if (e.key === 'Enter' && !e.repeat) {
      e.preventDefault()
      select(1)
      run()
    }
    return
  }
  e.preventDefault()
  if (e.code === 'Escape') {
    if (!e.repeat) back()
    return
  }
  if (
    !capture &&
    (e.code === 'Enter' || e.code === 'Space') &&
    e.target instanceof HTMLButtonElement &&
    e.target.matches(':focus-visible')
  ) {
    if (!e.repeat) e.target.click()
    return
  }
  if (session && page === 'room') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') return changeFighter(-1)
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return changeFighter(1)
    if (e.code === 'ArrowUp' || e.code === 'KeyW') return session.map(-1)
    if (e.code === 'ArrowDown' || e.code === 'KeyS') return session.map(1)
  }
  if (capture) {
    if (!e.repeat) rebind(e.code)
    return
  }
  if (!e.repeat) {
    held.add(e.code)
    pressed.add(e.code)
  }
  if (page === 'fight') {
    if (e.code === 'F2' && !e.repeat) view.debug = !view.debug
    if (e.code === 'F3' && !e.repeat) {
      showStats = !showStats
      stats.hidden = !showStats
      if (showStats) stats.textContent = frameMeter.label()
    }
    return
  }
  highlight()
  if (page === 'select' && draftKey(e.code)) return
  if (e.code === 'Enter' || e.code === 'Space') {
    if (!e.repeat) run()
    return
  }
  const arrow = e.code.startsWith('Arrow')
  if (!arrow || page === 'versus') return
  const horizontal = e.code === 'ArrowLeft' || e.code === 'ArrowRight'
  const dir = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1
  navigate(horizontal, dir)
})
function navigate(horizontal: boolean, dir: number) {
  if (page === 'versus') return
  const focused = screen.querySelector('button:focus-visible')
  if (horizontal && page === 'settings' && cursor < Object.keys(settingNames).length) {
    run(dir)
    return
  }
  let next = cursor + dir
  if (page === 'keys' && !horizontal) {
    const last = choices.length - 1
    next = cursor === last ? (dir > 0 ? 0 : last - 2) : cursor + dir * 2
    if (next < 0 || next >= last) next = last
  }
  select(next)
  if (focused)
    screen.querySelector<HTMLButtonElement>('[data-id="' + cursor + '"]')?.focus({ preventScroll: true })
  audio.play('move')
}
window.addEventListener('keyup', (e) => {
  held.delete(e.code)
  highlight()
})
function loseFocus() {
  touch?.clear()
  held.clear()
  pressed.clear()
  if (!session && page === 'fight') go('pause')
  if (!session && page === 'versus') go('stage')
  audio.suspend()
}
window.addEventListener('blur', loseFocus)
window.addEventListener('pagehide', () => {
  if (session) leave()
})
document.addEventListener('visibilitychange', () => {
  frameMeter.reset()
  if (document.hidden) loseFocus()
})
// Each step consumes edges synchronously, including catch-up steps.
const controls = [input(), input()]
function inputs() {
  for (let i = 0; i < controls.length; i++) {
    const keys = controls[i],
      map = settings.keys[i]
    keys.held.clear()
    keys.pressed.clear()
    for (const key of actions) {
      const code = map[key]
      const tap = pressed.has(code)
      if (tap) keys.pressed.add(key)
      if (tap || held.has(code)) keys.held.add(key)
    }
    pads.merge(i, keys)
    if (i === 0) touch?.merge(keys)
  }
  return controls
}
let last = performance.now()
const clock = new FixedClock()
function onlineTick(s: Session, now: number) {
  const net = s.game!
  // A replay replaces the match. Compare positions at the same tick before
  // advancing, so ordinary movement is never mistaken for a correction.
  if (match !== net.match) view.presentation.reconcile(match, net.match, net.seat)
  if (!net.stalled) {
    const mask = encode(inputs()[0])
    s.peer.input(net.frame, mask)
    net.advance(mask)
    pressed.clear()
    stalledSince = 0
  } else if (!stalledSince) stalledSince = now
  match = net.match
  match.events = net.drain(match.events)
  if (net.finished) s.finish()
}
function networkStatus(s: Session, now: number) {
  const ping = screen.querySelector<HTMLElement>('[data-ping]')
  if (ping) {
    const value = s.peer.interrupted ? 'RECONECTANDO' : s.peer.ping < 0 ? '…' : s.peer.ping + ' ms'
    if (ping.textContent !== value) ping.textContent = value
    ping.parentElement!.classList.toggle('slow', s.peer.interrupted || s.peer.ping > 130)
  }
  const countdown = screen.querySelector<HTMLElement>('[data-expires]')
  if (countdown) {
    const left = Math.max(0, Math.ceil((s.peer.expires - Date.now()) / 1000))
    const value = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
    if (countdown.textContent !== value) countdown.textContent = value
  }
  const stall = screen.querySelector<HTMLElement>('.net-stall')
  if (stall) {
    const info =
      s.peer.interrupted || (stalledSince && now - stalledSince > 400)
        ? 'Esperando la conexión de tu rival…'
        : ''
    if (stall.textContent !== info) stall.textContent = info
    if (stalledSince && now - stalledSince > 20000) leave('Tu rival ha dejado de responder.')
  }
}
function frozenScreen() {
  return (
    page === 'pause' ||
    (page === 'guide' && guideReturn === 'pause') ||
    ((page === 'settings' || page === 'keys') && settingsReturn === 'pause')
  )
}
function updateMusic() {
  const arena = view.arena.music ?? view.arena.image
  if (page === 'versus') return audio.update(arena, 'intro')
  if (frozenScreen() || (page === 'pads' && padsReturn === 'settings' && settingsReturn === 'pause'))
    return audio.update(arena, 'pause')
  if (page !== 'fight') return audio.update()
  if (match.phase === 'intro') return audio.update(arena, 'intro')
  if (match.phase !== 'playing') return audio.update(arena, 'outro')
  const lowLife = Math.min(match.players[0].hp, match.players[1].hp) <= R.life * 0.3
  const lastSeconds = match.mode !== 'training' && match.clock <= 10 * R.hz
  audio.update(arena, lowLife || lastSeconds ? 'danger' : 'normal')
}
function resize() {
  const width = touch ? document.body.clientWidth : innerWidth
  const height = touch ? document.body.clientHeight : innerHeight
  const portrait = tactile && width < height
  const menu = portrait && page !== 'fight'
  // Keep the entire arena visible. In landscape the extra scenery on both
  // sides leaves room for thumbs. In portrait the pad sits below the canvas.
  const gutter = touch && !portrait && page === 'fight' ? Math.min(width * 0.17, 215) : 0
  const scale = menu
    ? Math.min(width / 680, height / (page === 'guide' ? 1260 : 1080))
    : Math.min((width - 2 * gutter) / 1280, height / 720)
  if (!scale) return
  if (touch) {
    touch.clear()
    document.body.classList.toggle('tall-menu', menu)
    document.body.classList.toggle('tall-fight', portrait && !menu)
    game.style.height = menu ? height / scale + 'px' : ''
    const extra = height - 720 * scale
    const top = portrait ? Math.max(0, extra - 260) * 0.42 : Math.max(0, (extra - 96) / 2)
    game.style.top = page === 'fight' ? top + 360 * scale + 'px' : ''
    if (page === 'fight') {
      view.energyScale = touch.layout(width, height, scale, top, portrait)
    }
  }
  // Extra backing pixels per side. The artwork spans at most twice the arena.
  const wing =
    menu || scale === width / 1280 ? 0 : Math.min(R.width, Math.ceil(width / (2 * scale)) - R.width)
  game.style.setProperty('--scale', String(scale))
  game.style.setProperty('--wing', wing + 'px')
  if (!view.resize(wing)) return
  // Canvas resizing clears its pixels, even on screens without a render loop.
  if (frozenScreen()) view.redrawPaused(match, clock.fraction)
  else if (page === 'results') view.resultsBackdrop()
}
window.addEventListener('resize', resize)
resize()
function frame(now: number) {
  pollPads()
  if (session) networkStatus(session, now)
  const steps = clock.advance(now - last)
  last = now
  if (page === 'versus' && now - versusTime >= 3000) start()
  if (preparing?.next().done) preparing = undefined
  for (let i = 0; i < steps; i++) {
    if (page === 'fight') {
      if (session) onlineTick(session, now)
      else {
        match.step(inputs())
        pressed.clear()
      }
      view.effects(match)
      if (settings.rumble && match.events.length && !document.hidden && document.hasFocus())
        pads.feedback(match.events, session?.peer.seat ?? (mode === 'cpu' ? 0 : undefined))
      for (const event of match.events)
        audio.play(
          event.kind,
          event.force,
          event.attack,
          match.fighters[event.kind === 'hit' ? 1 - event.player : event.player].rig,
          event,
        )
      if (!session && match.phase === 'finished') go('results')
    }
  }
  if (page === 'fight') {
    announcements.update(match, now)
    if (touch) touch.showEnergy(match.players[session?.peer.seat ?? 0].energy === R.maxEnergy)
    if (match.mode === 'training') {
      for (const p of match.players) {
        if (hintFaces[p.id] === p.face) continue
        view.practiceKeys[p.id] = comboKeys(p.id)
        view.followKeys[p.id] =
          (p.style.kind === 'spam' ? 'AIRE · ' : '') + comboKeys(p.id, [p.style.follow])[0]
        hintFaces[p.id] = p.face
      }
    }
    const startDraw = performance.now()
    view.fight(match, now, session && stalledSince ? 1 : clock.fraction)
    if (frameMeter.sample(now, performance.now() - startDraw) && showStats)
      stats.textContent = frameMeter.label()
  } else if (page !== 'results' && !frozenScreen())
    view.backdrop(now, ['select', 'stage', 'versus', 'room'].includes(page))
  if (page === 'select' || page === 'versus') previews.draw(images, now)
  updateMusic()
  requestAnimationFrame(frame)
}
for (const fighter of draft.fighters) {
  for (const name of [fighter.portrait, ...fighter.colors])
    game.style.setProperty('--art-' + name, 'url(' + sources[name] + ')')
}
screen.addEventListener('focusin', (e) => {
  if (page === 'online' && e.target instanceof HTMLInputElement) select(1)
  if (e.target instanceof HTMLButtonElement && e.target.dataset.id && e.target.matches(':focus-visible'))
    select(Number(e.target.dataset.id))
})
if (pack.online && web && roomCode.test(invitation)) {
  history.replaceState(null, '', location.pathname + location.search)
  go('online', 1)
} else go('home')
requestAnimationFrame(frame)
