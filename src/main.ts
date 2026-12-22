import { FightControls } from './input/fight-controls.ts'
import { FightAnnouncements, menuAccent, rememberFocus } from './ui/accessibility.ts'
import { loadGame, AssetStore } from './packs/assets.ts'
import { host } from './core/host.ts'
import { FighterPreviews } from './ui/previews.ts'
import { actions, defaults, rules as R } from './core/content.ts'
import type { Mode } from './core/content.ts'
import { Controllers, browserPads, padLabels } from './input/gamepads.ts'
import { TouchControls, touchLabels } from './input/touch.ts'
import { Selection, updateSelection } from './ui/roster.ts'
import type { Direction } from './ui/roster.ts'
import { Match } from './combat/combat.ts'
import { Renderer } from './render/renderer.ts'
import { Sound } from './audio/audio.ts'
import { readSettings, saveSettings, keyName } from './core/preferences.ts'
import { pixel, logo, icon, configureBrand, escapeText } from './render/lettering.ts'
import { Session } from './online/online.ts'
import { cleanCode, entrance, bindNetworkStatus, onlineHud, roomScreen, roomCode } from './ui/lobby.ts'
import { FixedClock, FrameMeter } from './core/timing.ts'
import type { Choice, Page } from './ui/menu.ts'
import { option, menuButtons, layer as menuLayer, pageHints } from './ui/menu.ts'
import { settingsScreen, keyboardScreen, assignKey, keysIndex, settingNames } from './ui/settings-menu.ts'
import { padGuide, guideScreen, comboLabels } from './ui/guide.ts'
import { selectScreen, stageScreen, fighters, victoryScreen, pauseQuip } from './ui/match-screens.ts'
import { viewport } from './ui/viewport.ts'

const pads = new Controllers()
const el = (id: string) => document.getElementById(id)!
const game = el('game'),
  screen = el('screen'),
  tools = el('tools')
const announcements = new FightAnnouncements(el('fight-status'))
const tactile =
  matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches)
const pack = await loadGame(tactile)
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
const touch = tactile ? new TouchControls(el('touch'), back, turnScreen) : undefined
let touchDraft = tactile
document.body.classList.toggle('tactile', tactile)
const draft = new Selection(pack.fighters, arenas, pack.scope)
if (touch) el('assets').remove()
await store.preload()
el('boot').remove()
const view = new Renderer(el('world') as HTMLCanvasElement, images, settings)
view.arena = custom ? arenas[0] : (arenas[1] ?? arenas[0])
const frameMeter = new FrameMeter()
const stats = el('frame-stats')
let showStats = false
let preparing: ReturnType<Renderer['prepare']> | undefined
let battleLoad: ReturnType<AssetStore['battle']>
let battleError = false
let page: Page = 'home',
  cursor = 0,
  mode: Mode = 'versus',
  choices: Choice[] = [],
  match: Match
let session: Session | undefined
let updateNetwork: ReturnType<typeof bindNetworkStatus>
let invitation = cleanCode(
  new URLSearchParams(location.hash.slice(1)).get('sala') ||
    new URLSearchParams(location.search).get('sala') ||
    '',
)
const direct = new URLSearchParams(location.hash.slice(1)).has('pelea') && pack.fighters.length > 1
let roomError = ''
let exitUntil = 0
const web = location.protocol === 'https:' || location.protocol === 'http:'
let capture = false,
  versusTime = 0,
  noticeTimer = 0
let advanced: boolean | 'defense' = false
let guideReturn: Page = 'modes',
  settingsReturn: Page = 'home'
const controls = new FightControls()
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
        (touch ? tool('rotate', 'Girar pantalla', 'rotate') : '') +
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
  if (name === 'rotate') return turnScreen()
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
    else {
      draft.resetReady()
      draft.chosen = [true, true]
      draft.touchSide = 0
    }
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
  controls.clear()
  if (next === 'stage' || next === 'versus') {
    store.select(draft.picks)
    if (!battleLoad || next === 'stage') loadBattle()
  } else battleLoad = undefined
  if (next === 'modes' || next === 'online' || next === 'stage' || next === 'room') {
    store
      .stages()
      ?.then(() => {
        for (const img of screen.querySelectorAll<HTMLImageElement>('img[data-stage-art]:not([src])'))
          img.src = sources[img.dataset.stageArt!]
      })
      .catch(() => {
        // Entering the stage or the fight retries any incomplete previews.
        if (page === 'stage' || page === 'room') notify('No se pudieron cargar las vistas previas')
      })
  }
  if (next === 'versus') {
    versusTime = performance.now()
    preparing = battleLoad ? undefined : view.prepare(draft.picks)
  } else preparing = undefined
  render()
}
function loadBattle() {
  battleError = false
  const task = store.battle(draft.picks)
  battleLoad = task
  if (!task) return
  task
    .then(() => {
      if (task !== battleLoad) return
      if (page === 'versus') {
        preparing = view.prepare(draft.picks)
        const message = screen.querySelector('.battle-loading')
        if (message) {
          message.className = 'banter'
          message.textContent = '«' + draft.picks[0].intro + '»'
        }
      }
      battleLoad = undefined
    })
    .catch(() => {
      if (task !== battleLoad) return
      battleError = true
      if (page === 'versus') render()
      else battleLoad = undefined
    })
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
        const index = advanced === 'defense' ? 2 : 1
        advanced = false
        go('guide', index)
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
  if (battleLoad) return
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
    caption.innerHTML = pixel(view.arena.name, 30) + '<span>' + escapeText(view.arena.line) + '</span>'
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
const changeFighters = option('Cambiar personajes', () => go('select'))
function menu(items: Choice[], cls = 'center') {
  choices = items
  return menuButtons(items, cls)
}
function hints(text?: string, extra?: string) {
  return pageHints(page, !!touch, pads.names(), text, extra)
}
function layer(title: string, html: string, foot = hints(), style = '') {
  return menuLayer(title, html, foot, style)
}
let padsReturn: Page = 'settings'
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
  if (touchDraft && !draft.chosen.every(Boolean)) return
  if (draft.available) go('stage')
  else notify('Elige un luchador disponible')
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
  if (touchDraft) {
    render()
    return
  }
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
      if (command === 'left' || command === 'right' || command === 'up' || command === 'down')
        session.move(command)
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
  const result = settingsScreen(
    settings,
    hints(
      'CAMBIAR',
      settingsReturn === 'pause' ? 'Reglas desde la próxima partida' : 'Guardado automático',
    ),
    {
      change() {
        persist()
        render()
      },
      pads() {
        padsReturn = 'settings'
        go('pads')
      },
      keyboard() {
        go('keys')
      },
    },
  )
  choices = result.choices
  return result.html
}
function bindings() {
  const result = keyboardScreen(
    settings,
    cursor,
    capture,
    hints('ASIGNAR', 'Pulsa varias teclas para probarlas'),
    () => {
      capture = true
      render()
    },
    () => {
      settings.keys = defaults().keys
      persist()
      render()
    },
  )
  choices = result.choices
  return result.html
}
function rebind(code: string) {
  if (!assignKey(settings, cursor, code)) return notify('Tecla reservada. Prueba otra.')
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
function labels() {
  return { settings, names: pads.names(), touch: !!touch }
}
function guide() {
  const actions = advanced
    ? menu([option('Volver', back)])
    : menu(
        [
          option('Volver', back),
          option('Técnicas de combate', () => {
            advanced = true
            go('guide')
          }),
          option('Defensa', () => {
            advanced = 'defense'
            go('guide')
          }),
        ],
        'guide-actions',
      )
  return guideScreen(labels(), guideReturn === 'pause' ? match : undefined, advanced, actions, hints())
}
function stages() {
  choices = arenas.map((a) => option(a.name, () => go('versus')))
  const action = touchDraft
    ? '<button class="option fight-now selected" data-fight aria-label="Luchar">' +
      pixel('Luchar', 25) +
      '</button>'
    : ''
  return stageScreen(arenas, sources, touchDraft ? '' : hints('¡A LUCHAR!', 'HUELVA · ESPAÑA'), action)
}
function resultScreen() {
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
  return victoryScreen(match, actions)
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
  const result = entrance(
    connect,
    () => {
      const field = el('room-code') as HTMLInputElement
      const id = cleanCode(field.value)
      if (!roomCode.test(id)) {
        notify('Introduce los ocho caracteres de la sala')
        field.focus()
        return
      }
      connect(id)
    },
    invitation,
    roomError,
    custom ? draft.fighters.slice(0, 2).map((f) => f.portrait) : undefined,
  )
  choices = result.choices
  return layer('Jugar online', result.html, hints('ELEGIR', 'SOLO ENTRE COLEGAS'), 'net')
}
function leave(error = '') {
  const prev = session
  session = undefined
  prev?.peer.close()
  exitUntil = 0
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
        exitUntil = 0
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
async function copyInvite() {
  if (!session?.peer.waiting) return
  const url = new URL(location.pathname + location.search, location.origin)
  // A private site can recognise the guest before it serves the game.
  if (host.seat) url.searchParams.set('seat', session.peer.id)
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
    case 'room': {
      const result = roomScreen(session!, draft, sources, !!touch, pads.names()[0] === 'PlayStation')
      choices = result.choices
      return result.html
    }
    case 'select':
      return selectScreen(
        draft,
        pads.names(),
        settings,
        touchDraft,
        menu([option(touchDraft ? 'Elegir mapa' : 'Confirmar', confirmPicks)]),
      )
    case 'pads':
      return padGuide(pads.names(), menu([option('Volver', back)]), hints())
    case 'stage':
      return stages()
    case 'versus':
      choices = session ? [] : [option('Saltar', start)]
      return layer(
        view.arena.name,
        fighters(draft, mode) +
          (battleLoad
            ? battleError
              ? '<button class="battle-retry" data-retry>Reintentar descarga</button>'
              : '<p class="battle-loading" role="status">Cargando combate…</p>'
            : '<p class="banter">«' + escapeText(draft.picks[0].intro) + '»</p>'),
        '',
      )
    case 'fight':
      return session ? onlineHud(session.peer, !!touch) : ''
    case 'pause':
      return layer(
        'Pausa',
        '<p class="pause-quip">' +
          pauseQuip(match, view.arena) +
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
  updateNetwork = session && bindNetworkStatus(screen, session.peer)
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
  if (capture || e.pointerType === 'touch') return
  if (page === 'select' && !touchDraft) {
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
  if (element.closest('[data-retry]')) {
    loadBattle()
    render()
    return
  }
  if (element.closest('[data-fight]')) return run()
  const side = element.closest<HTMLElement>('[data-side]')
  if (side) {
    draft.touchSide = Number(side.dataset.side)
    audio.play('move')
    render()
    return
  }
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
    if (touchDraft) {
      draft.chooseTouch(Number(tile.dataset.slot))
      audio.play('ok')
      render()
      return
    }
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
    if (touchDraft && page === 'stage') {
      audio.play('move')
      return
    }
    const value = b.classList.contains('row') && b.querySelector('b')
    if (touch && value && e.detail > 0) {
      run(touch.horizontal(e, value.getBoundingClientRect()) < 0.5 ? -1 : 1)
    } else {
      const r = b.getBoundingClientRect()
      run(e.detail > 0 && value && e.clientX < r.left + r.width * 0.68 ? -1 : 1)
    }
  }
}
function highlight() {
  if (page !== 'keys' || capture) return
  screen.querySelectorAll<HTMLElement>('.binding').forEach((el, i) => {
    el.classList.toggle('pressed', controls.isHeld(settings.keys[i % 2][actions[Math.floor(i / 2)]]))
  })
}
window.addEventListener('pointerdown', (event) => {
  audio.unlock()
  if (touch && page === 'modes') touchDraft = event.pointerType !== 'mouse'
})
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
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') return session.move('left')
    if (e.code === 'ArrowRight' || e.code === 'KeyD') return session.move('right')
    if (e.code === 'ArrowUp' || e.code === 'KeyW') return session.move('up')
    if (e.code === 'ArrowDown' || e.code === 'KeyS') return session.move('down')
  }
  if (capture) {
    if (!e.repeat) rebind(e.code)
    return
  }
  if (!e.repeat) controls.press(e.code)
  if (page === 'fight') {
    if (e.code === 'F2' && !e.repeat) view.debug = !view.debug
    if (e.code === 'F3' && !e.repeat) {
      showStats = !showStats
      stats.hidden = !showStats
      if (showStats) {
        frameMeter.reset()
        stats.textContent = frameMeter.label()
      }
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
  controls.release(e.code)
  highlight()
})
function loseFocus() {
  touch?.clear()
  controls.clear()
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
let last = performance.now()
const clock = new FixedClock()
function onlineInput() {
  return controls.read(settings.keys, pads, touch)[0]
}
function onlineTick(s: Session, now: number) {
  const net = s.game!
  // A replay replaces the match. Compare positions at the same tick before
  // advancing, so ordinary movement is never mistaken for a correction.
  if (match !== net.match) view.presentation.reconcile(match, net.match, net.seat)
  match = s.advance(now, onlineInput)
  if (net.finished) s.finish()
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
function turnScreen() {
  touch?.turn()
  resize()
}
function resize() {
  const { width, height } = touch?.measure() ?? { width: innerWidth, height: innerHeight }
  const layout = viewport(width, height, !!touch, page)
  if (!layout) return
  const { scale, top, portrait, menu, wing } = layout
  if (touch) {
    touch.clear()
    document.body.classList.toggle('tall-menu', menu)
    document.body.classList.toggle('tall-fight', portrait && !menu)
    game.style.height = menu ? height / scale + 'px' : ''
    game.style.top = page === 'fight' ? top + 360 * scale + 'px' : ''
    if (page === 'fight') {
      view.setTouchArea(touch.layout(width, height, scale, top, portrait))
    }
  }
  game.style.setProperty('--scale', String(scale))
  game.style.setProperty('--wing', wing + 'px')
  if (!view.resize(wing)) return
  // Canvas resizing clears its pixels, even on screens without a render loop.
  if (frozenScreen()) view.redrawPaused(match, clock.fraction)
  else if (page === 'results') view.resultsBackdrop()
}
if (touch) new ResizeObserver(resize).observe(document.body)
else window.addEventListener('resize', resize)
resize()
function stepFight(now: number) {
  if (session) onlineTick(session, now)
  else {
    match.step(controls.read(settings.keys, pads, touch))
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
function drawFight(now: number) {
  announcements.update(match, now)
  touch?.update(match.players[session?.peer.seat ?? 0])
  if (match.mode === 'training') {
    for (const p of match.players) {
      if (hintFaces[p.id] === p.face) continue
      view.practiceKeys[p.id] = comboLabels(labels(), match, p.id)
      view.followKeys[p.id] =
        (p.style.kind === 'spam' ? 'AIRE · ' : '') +
        comboLabels(labels(), match, p.id, [p.style.follow])[0]
      hintFaces[p.id] = p.face
    }
  }
  const startDraw = showStats ? performance.now() : 0
  view.fight(match, now, session?.stalled ? 1 : clock.fraction)
  if (showStats && frameMeter.sample(now, performance.now() - startDraw))
    stats.textContent = frameMeter.label()
}
function frame(now: number) {
  pollPads()
  if (session) {
    const wait = session.waitTime(now)
    updateNetwork?.(wait)
    if (page === 'fight' && wait > 20000) leave('Tu rival ha dejado de responder.')
  }
  const steps = clock.advance(now - last)
  last = now
  if (page === 'versus' && now - versusTime >= 3000) start()
  if (preparing?.next().done) preparing = undefined
  for (let i = 0; i < steps; i++) {
    if (page === 'fight') stepFight(now)
  }
  if (page === 'fight') drawFight(now)
  else if (page !== 'results' && !frozenScreen())
    view.backdrop(
      now,
      ['select', 'stage', 'versus', 'room'].includes(page) &&
        !!images[view.arena.image + (view.left ? 'Wide' : '')],
    )
  if (page === 'select' || page === 'versus') previews.draw(images, now)
  updateMusic()
  requestAnimationFrame(frame)
}
for (const fighter of draft.fighters) {
  for (const name of [fighter.portrait, ...fighter.colors])
    if (sources[name]) game.style.setProperty('--art-' + name, 'url(' + sources[name] + ')')
}
screen.addEventListener('focusin', (e) => {
  if (page === 'online' && e.target instanceof HTMLInputElement) select(1)
  if (e.target instanceof HTMLButtonElement && e.target.dataset.id && e.target.matches(':focus-visible'))
    select(Number(e.target.dataset.id))
})
if (pack.online && web && roomCode.test(invitation)) {
  history.replaceState(null, '', location.pathname + location.search)
  go('online', 1)
} else if (direct) {
  // A shared link can open on the presentation of the first two fighters.
  history.replaceState(null, '', location.pathname + location.search)
  mode = 'cpu'
  draft.reset(mode)
  draft.positions = [0, 1]
  pads.preferFirst()
  go('versus')
} else go('home')
requestAnimationFrame(frame)
