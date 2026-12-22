import { hostPath } from '../core/host.ts'

type Seat = { id: string; seat: number; key: string; scope: string }
type Events = {
  open: () => void
  message: (data: string | ArrayBuffer) => void
  fail: (reason: string) => void
}

const noRelay = 'No se pudo emparejar la sala en el servidor. Cread otra sala.'
// A function can reach its lifetime limit. Reconnect both sides and replay
// only the packets the other browser has not yet processed.
export class Relay {
  private socket?: WebSocket
  private history: string[] = []
  private sent = 0
  private received = 0
  private retry = 0
  private limit = 0
  private handshake = 0
  private stopped = false
  private seat: Seat
  private events: Events
  connected = false

  constructor(seat: Seat, events: Events) {
    this.seat = seat
    this.events = events
  }
  connect() {
    if (this.stopped) return
    const url = new URL(hostPath('/api/relay'), location.origin)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    if (!this.limit) this.limit = window.setTimeout(() => this.events.fail(noRelay), 17000)
    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      this.events.fail('El navegador bloqueó la conexión al servidor.')
      return
    }
    this.socket = socket
    // Peers can land on different instances. Keep the host waiting longer
    // while the guest retries with jitter. Only the matching pair receives next.
    this.handshake = window.setTimeout(() => socket.close(), this.seat.seat ? 2900 : 7800)
    socket.onopen = () => socket.send(JSON.stringify({ ...this.seat, next: this.received }))
    socket.onmessage = (event) => {
      if (this.stopped || socket !== this.socket) return
      let packet
      try {
        packet = JSON.parse(event.data)
      } catch {
        return socket.close()
      }
      if (!this.connected) {
        const next = packet?.next
        if (!Number.isSafeInteger(next) || next > this.sent || next < this.sent - this.history.length)
          return this.events.fail('No se pudo recuperar el combate. Cread otra sala.')
        clearTimeout(this.handshake)
        clearTimeout(this.limit)
        this.limit = 0
        this.connected = true
        for (const msg of this.history.slice(this.history.length - (this.sent - next))) socket.send(msg)
        this.events.open()
        return
      }
      if (!Array.isArray(packet) || packet[0] !== this.received++) return this.events.fail(noRelay)
      if (typeof packet[1] === 'string') this.events.message(packet[1])
      else if (
        packet.length === 3 &&
        packet.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 0xffffffff)
      ) {
        const view = new DataView(new ArrayBuffer(8))
        view.setUint32(0, packet[1])
        view.setUint32(4, packet[2])
        this.events.message(view.buffer)
      } else this.events.fail(noRelay)
    }
    socket.onclose = (e) => {
      if (this.stopped || socket !== this.socket) return
      clearTimeout(this.handshake)
      this.connected = false
      if (e.code === 4003) return this.events.fail('La sesión de sala ya no es válida. Cread otra sala.')
      this.retry = window.setTimeout(() => this.connect(), 320 + Math.random() * 360)
    }
  }
  send(data: string | ArrayBuffer) {
    const view = typeof data === 'string' ? null : new DataView(data)
    const msg = JSON.stringify(
      view ? [this.sent++, view.getUint32(0), view.getUint32(4)] : [this.sent++, data],
    )
    this.history.push(msg)
    if (this.history.length > 256) this.history.shift()
    if (this.connected && this.socket?.readyState === WebSocket.OPEN) {
      if (this.socket.bufferedAmount > 64000) this.socket.close()
      else this.socket.send(msg)
    }
  }
  close() {
    this.stopped = true
    clearTimeout(this.limit)
    clearTimeout(this.handshake)
    clearTimeout(this.retry)
    this.socket?.close()
  }
  reconnect() {
    if (this.stopped || !this.connected) return
    this.connected = false
    const previous = this.socket
    this.socket = undefined
    previous?.close()
    this.connect()
  }
}
