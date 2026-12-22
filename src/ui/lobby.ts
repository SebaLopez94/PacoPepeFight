import { layer, option, choiceButton, menuButtons } from './menu.ts'
import type { Session } from '../online/online.ts'
import { pixel, escapeText } from '../render/lettering.ts'
import type { Selection } from './roster.ts'
import type { Peer } from '../online/peer.ts'

export const roomCode = /^[A-HJ-NP-Z2-9]{8}$/
export const cleanCode = (s: string) => s.toUpperCase().replace(/[-\s]/g, '')
export const displayCode = (s: string) => s.slice(0, 4) + '-' + s.slice(4)
const signal = '<i class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></i>'
function meter(peer: Peer) {
  return `<span class="meter">${signal} J${peer.seat + 1} · <span data-ping>…</span></span>`
}
export function entrance(
  connect: (code: string) => void,
  joinRoom: () => void,
  code: string,
  error: string,
  portraits = ['pacoPortrait', 'fedePortrait'],
) {
  const choices = [option('Crear sala', () => connect('')), option('Unirse a sala', joinRoom)]
  const html = `<section class="portal">
    <article style="--hero:var(--art-${portraits[0]})">
      <div class="net-art"></div><small>01 &nbsp; / &nbsp; ANFITRIÓN</small>
      <strong>Hoy invitas tú</strong>
      <p>Abre una sala y pasa el enlace.<br>El que pierda paga la ronda.</p>
      ${choiceButton(choices[0], 0)}
    </article>
    <article style="--hero:var(--art-${portraits[1]})">
      <div class="net-art"></div><small>02 &nbsp; / &nbsp; INVITADO</small>
      <label for="room-code">Código de sala</label>
      <input id="room-code" maxlength="12" placeholder="XXXX-XXXX" value="${roomCode.test(code) ? displayCode(code) : ''}"
        autocomplete="off" autocapitalize="characters" spellcheck="false">
      ${choiceButton(choices[1], 1)}
    </article>
  </section>
  <div class="net-info" role="status">${escapeText(error) || (roomCode.test(code) ? 'INVITACIÓN RECIBIDA &nbsp; · &nbsp; PULSA UNIRSE A SALA' : '1 CONTRA 1 &nbsp; · &nbsp; SALAS PRIVADAS &nbsp; · &nbsp; SIN REGISTRO')}</div>`
  return { choices, html }
}
function room(
  peer: Peer,
  draft: Selection,
  stage: number,
  sources: Record<string, string>,
  seconds: number,
  wins: number,
  action: string,
) {
  const local = peer.seat,
    locked = draft.ready[local]
  const arena = draft.stages[stage]
  const canMap = !local && !locked
  const side = (i: number) => {
    const f = draft.picks[i]
    const vacant = !peer.online && i !== local
    const label = i === local ? 'TÚ' : i ? 'INVITADO' : 'ANFITRIÓN'
    const status = vacant ? 'ESPERANDO' : draft.ready[i] ? 'LISTO' : 'ELIGIENDO'
    return `<article class="net-fighter ${i ? 'away' : ''} ${vacant ? 'vacant' : ''}">
      ${vacant ? '<b class="missing">?</b>' : `<div class="portrait" style="background-image:var(--art-${f.portrait})"></div>`}
      <div class="net-tag">J${i + 1} &nbsp; ${label}</div>
      <div class="net-name">${pixel(vacant ? '¿Quién se apunta?' : f.name, vacant || f.name.length > 15 ? 16 : 20)}
      <small class="${draft.ready[i] ? 'ok' : ''}">${status}</small></div>
    </article>`
  }
  const tiles = draft.fighters
    .map((f, i) => {
      const ids = draft.positions
        .map((p, j) =>
          p === i && (j === local || peer.online) ? `<b class="seat-${j}">J${j + 1}</b>` : '',
        )
        .join('')
      return `<button data-pick="${i}" aria-label="${escapeText(f.name)}" aria-pressed="${draft.positions[local] === i}"
      ${locked ? 'disabled' : ''} style="background-image:var(--art-${f.portrait})">${ids}</button>`
    })
    .join('')
  const status = peer.online
    ? `<span class="ok">CONECTADOS</span> ${meter(peer)}`
    : peer.waiting
      ? '<button data-copy>Copiar enlace</button> <span data-expires></span>'
      : '<span>Conectando…</span>'
  return `<div class="room-top"><span>SALA <b id="invite">${peer.id ? displayCode(peer.id) : '····'}</b></span>${status}</div>
    <div class="ring">
      ${side(0)}
      <section class="venue">
        <small>${canMap ? 'ELIGE ESCENARIO' : 'ESCENARIO DEL ANFITRIÓN'}</small>
        <div class="map-preview">
          <img alt="" data-stage-art="${arena.image}" ${sources[arena.image] ? `src="${sources[arena.image]}"` : ''}>
          ${canMap ? '<button data-map="-1" aria-label="Escenario anterior">‹</button><button data-map="1" aria-label="Escenario siguiente">›</button>' : ''}
          <strong>${escapeText(arena.name)}</strong>
        </div>
        <small>${seconds} S &nbsp; · &nbsp; ${wins} ${wins === 1 ? 'VICTORIA' : 'VICTORIAS'}</small>
        ${action}
      </section>
      ${side(1)}
    </div>
    <div class="net-roster">${tiles}</div>`
}

export function roomScreen(
  s: Session,
  draft: Selection,
  sources: Record<string, string>,
  touch: boolean,
  playstation: boolean,
) {
  const choices = s.ready && !s.locked ? [option('Estoy listo', () => s.lock())] : []
  const action = choices.length
    ? menuButtons(choices)
    : '<div class="net-wait">' +
      pixel(s.locked ? 'Esperando rival' : s.peer.waiting ? 'Invita a un colega' : 'Conectando...', 16) +
      '</div>'
  const foot =
    '<footer><span>← → LUCHADOR</span>' +
    (s.peer.seat === 0 ? '<span>↑ ↓ MAPA</span>' : '') +
    '<span>INTRO / ' +
    (playstation ? '✕' : 'A') +
    ' · LISTO</span><span class="right">CONTROLES J1 &nbsp; · &nbsp; ESC SALIR</span></footer>'
  const html = layer(
    'Sala privada',
    room(s.peer, draft, s.stage, sources, s.rules.seconds, s.rules.wins, action),
    touch ? '' : foot,
    'net',
  )
  return { choices, html }
}

export function onlineHud(peer: Peer, touch: boolean) {
  return `<div class="net-hud">${meter(peer)}
        ${touch ? '' : '<button class="net-exit" data-leave>Esc · Salir</button>'}
        <span class="net-stall" role="status"></span></div>`
}

export function bindNetworkStatus(screen: HTMLElement, peer: Peer) {
  const ping = screen.querySelector<HTMLElement>('[data-ping]')
  const countdown = screen.querySelector<HTMLElement>('[data-expires]')
  const stall = screen.querySelector<HTMLElement>('.net-stall')
  if (!ping && !countdown && !stall) return
  let lastSecond = -1
  return (waitMs: number) => {
    const interrupted = peer.interrupted
    if (ping) {
      const value = interrupted ? 'RECONECTANDO' : peer.ping < 0 ? '…' : peer.ping + ' ms'
      if (ping.textContent !== value) {
        ping.textContent = value
        ping.parentElement!.classList.toggle('slow', interrupted || peer.ping > 130)
      }
    }
    if (countdown) {
      const left = Math.max(0, Math.ceil((peer.expires - Date.now()) / 1000))
      if (left !== lastSecond) {
        lastSecond = left
        countdown.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
      }
    }
    if (stall) {
      const info = interrupted || waitMs > 400 ? 'Esperando la conexión de tu rival…' : ''
      if (stall.textContent !== info) stall.textContent = info
    }
  }
}
