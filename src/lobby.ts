import { pixel, escapeText } from './lettering.ts'
import type { Selection } from './roster.ts'
import type { Peer } from './peer.ts'

export const roomCode = /^[A-HJ-NP-Z2-9]{8}$/
export const cleanCode = (s: string) => s.toUpperCase().replace(/[-\s]/g, '')
export const displayCode = (s: string) => s.slice(0, 4) + '-' + s.slice(4)
const signal = '<i class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></i>'
export function meter(peer: Peer) {
  return `<span class="meter">${signal} J${peer.seat + 1} · <span data-ping>…</span></span>`
}
export function entrance(
  create: string,
  join: string,
  code: string,
  error: string,
  portraits = ['pacoPortrait', 'fedePortrait'],
) {
  return `<section class="portal">
    <article style="--hero:var(--art-${portraits[0]})">
      <div class="net-art"></div><small>01 &nbsp; / &nbsp; ANFITRIÓN</small>
      <strong>Hoy invitas tú</strong>
      <p>Abre una sala y pasa el enlace.<br>El que pierda paga la ronda.</p>
      ${create}
    </article>
    <article style="--hero:var(--art-${portraits[1]})">
      <div class="net-art"></div><small>02 &nbsp; / &nbsp; INVITADO</small>
      <label for="room-code">Código de sala</label>
      <input id="room-code" maxlength="12" placeholder="XXXX-XXXX" value="${roomCode.test(code) ? displayCode(code) : ''}"
        autocomplete="off" autocapitalize="characters" spellcheck="false">
      ${join}
    </article>
  </section>
  <div class="net-info" role="status">${error || (roomCode.test(code) ? 'INVITACIÓN RECIBIDA &nbsp; · &nbsp; PULSA UNIRSE A SALA' : '1 CONTRA 1 &nbsp; · &nbsp; SALAS PRIVADAS &nbsp; · &nbsp; SIN REGISTRO')}</div>`
}
export function room(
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
          <img alt="" src="${sources[arena.image]}">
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
