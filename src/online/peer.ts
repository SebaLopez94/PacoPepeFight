import limits from '../../contracts/limits.json' with { type: 'json' }
import { Relay } from './relay.ts'
import { hostPath } from '../core/host.ts'

const messages: Record<number, string> = {
  400: 'Solicitud inválida. Actualizad la página y comprobad el código.',
  403: 'Acceso rechazado. Abrid el mismo dominio del juego.',
  404: 'La sala no existe o ha caducado.',
  409: 'Esta sala ya tiene rival. Pide una invitación nueva.',
  413: 'Versión antigua. Actualizad el juego antes de entrar.',
  429: 'Demasiados intentos. Espera un momento.',
}
const unavailable = 'No se pudo contactar con las salas. Vuelve a intentarlo.'
class RoomError extends Error {
  status: number
  constructor(status: number) {
    super(messages[status] || unavailable + ' (' + status + ')')
    this.status = status
  }
}

async function signal(op: string, data: object, stop?: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    stop?.throwIfAborted()
    const controller = new AbortController()
    const abort = () => controller.abort()
    const timer = setTimeout(abort, 8000)
    stop?.addEventListener('abort', abort)
    try {
      const response = await fetch(hostPath('/api/rooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, ...data }),
        keepalive: op === 'close',
        signal: controller.signal,
      })
      if (!response.ok) throw new RoomError(response.status)
      return await response.json()
    } catch (e) {
      if (
        attempt ||
        stop?.aborted ||
        op !== 'join' ||
        (e instanceof RoomError && e.status < 500 && e.status !== 404)
      )
        throw e
    } finally {
      clearTimeout(timer)
      stop?.removeEventListener('abort', abort)
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}

type Hooks = {
  status: () => void
  message: (data: Record<string, unknown>) => void
  input: (frame: number, mask: number) => void
  error: (message: string) => void
}

export class Peer {
  readonly seat: number
  private hooks: Hooks
  private relay?: Relay
  private abort = new AbortController()
  private timer = 0
  private lastSeen = 0
  private key = ''
  id: string
  ping = -1
  online = false
  waiting = false
  expires = 0

  private scope: string
  constructor(id: string, hooks: Hooks, scope: string) {
    this.scope = scope
    this.id = id
    this.seat = id ? 1 : 0
    this.hooks = hooks
  }

  private heartbeat() {
    const t = performance.now()
    if (t - this.lastSeen > 8500 && this.relay?.connected) {
      this.relay.reconnect()
      return
    }
    this.send({ t: 'ping', at: Math.round(t) })
  }
  get interrupted() {
    return this.online && (!this.relay?.connected || performance.now() - this.lastSeen > 4500)
  }
  private receive(data: string | ArrayBuffer) {
    if (this.abort.signal.aborted) return
    this.lastSeen = performance.now()
    if (data instanceof ArrayBuffer) {
      const packet = new DataView(data)
      this.hooks.input(packet.getUint32(0), packet.getUint32(4))
      return
    }
    if (data.length > 512) return
    let m
    try {
      m = JSON.parse(data)
    } catch {
      return
    }
    if (!m || typeof m.t !== 'string') return
    if (m.t === 'ping' && Number.isSafeInteger(m.at)) this.send({ t: 'pong', at: m.at })
    else if (m.t === 'pong' && Number.isSafeInteger(m.at))
      this.ping = Math.max(0, Math.min(9999, Math.round(performance.now() - m.at)))
    else if (m.t === 'bye') this.fail('Tu rival ha salido de la sala.')
    else this.hooks.message(m)
  }
  send(packet: object) {
    this.relay?.send(packet instanceof ArrayBuffer ? packet : JSON.stringify(packet))
  }
  input(frame: number, mask: number) {
    const packet = new DataView(new ArrayBuffer(8))
    packet.setUint32(0, frame)
    packet.setUint32(4, mask)
    this.send(packet.buffer)
  }

  private async host(stop: AbortSignal) {
    const created = await signal('create', { version: 2, scope: this.scope }, stop)
    this.id = created.id
    this.key = created.key
    this.waiting = true
    this.expires = Date.now() + limits.inviteMs
    this.hooks.status()
    let failures = 0
    while (!stop.aborted) {
      if (Date.now() > this.expires) throw new RoomError(404)
      await new Promise((resolve) => setTimeout(resolve, document.hidden ? 4000 : 2100))
      try {
        const answer = await signal('poll', { id: this.id, key: this.key, scope: this.scope }, stop)
        if (answer.joined) return
        failures = 0
      } catch (e) {
        if (++failures >= 3 || (e instanceof RoomError && e.status < 500)) throw e
      }
    }
  }
  private async join(stop: AbortSignal) {
    const storage = this.scope + ':join:' + this.id
    let key = ''
    try {
      key = sessionStorage.getItem(storage) || ''
    } catch {}
    if (!/^[a-f0-9]{48}$/.test(key))
      key = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
    this.key = key
    try {
      sessionStorage.setItem(storage, key)
    } catch {}
    await signal('join', { id: this.id, guest: key, scope: this.scope }, stop)
  }
  async connect() {
    const stop = this.abort.signal
    try {
      if (this.seat === 0) await this.host(stop)
      else await this.join(stop)
      if (stop.aborted) return
      this.waiting = false
      this.hooks.status()
      this.relay = new Relay(
        { id: this.id, seat: this.seat, key: this.key, scope: this.scope },
        {
          open: () => {
            this.lastSeen = performance.now()
            this.ping = -1
            if (!this.online) {
              this.online = true
              this.hooks.status()
              this.timer = window.setInterval(() => this.heartbeat(), 1500)
            }
            this.heartbeat()
          },
          message: (data) => this.receive(data),
          fail: (reason) => this.fail(reason),
        },
      )
      this.relay.connect()
    } catch (e) {
      this.fail(e instanceof RoomError ? e.message : unavailable)
    }
  }
  private fail(reason: string) {
    if (this.abort.signal.aborted) return
    this.close()
    this.hooks.error(reason)
  }
  close() {
    if (this.abort.signal.aborted) return
    this.abort.abort()
    clearInterval(this.timer)
    if (this.online) this.send({ t: 'bye' })
    this.relay?.close()
    if (this.seat === 0 && this.key)
      void signal('close', { id: this.id, key: this.key, scope: this.scope }).catch(() => {})
    if (this.seat === 1 && this.online) {
      try {
        sessionStorage.removeItem(this.scope + ':join:' + this.id)
      } catch {}
    }
  }
}
