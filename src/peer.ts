const messages: Record<number, string> = {
  400: 'Revisa el código de ocho caracteres.',
  404: 'La sala no existe o ha caducado.',
  409: 'Ya hay dos jugadores en esa sala.',
  429: 'Demasiados intentos. Espera un momento.',
}
const unavailable = 'No se pudo contactar con las salas. Vuelve a intentarlo.'
const noRoute = 'No hay conexión directa. Probad otra red y cread una sala nueva.'
class RoomError extends Error {}

async function signal(op: string, data: object, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(12000)
  const response = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...data }),
    keepalive: op === 'close',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) throw new RoomError(messages[response.status] || unavailable)
  return response.json()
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
  private pc: RTCPeerConnection
  private wire: RTCDataChannel
  private abort = new AbortController()
  private timer = 0
  private deadline = 0
  private lastSeen = 0
  private key = ''
  id: string
  ping = -1
  online = false
  waiting = false
  expires = 0

  constructor(id: string, hooks: Hooks) {
    this.id = id
    this.seat = id ? 1 : 0
    this.hooks = hooks
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
    this.pc = new RTCPeerConnection({
      iceServers: local ? [] : [{ urls: 'stun:stun.l.google.com:19302' }],
    })
    this.wire = this.pc.createDataChannel('paco-v1', { negotiated: true, id: 0 })
    this.wire.binaryType = 'arraybuffer'
    this.wire.onmessage = (event) => this.receive(event.data)
    this.wire.onopen = () => {
      if (this.abort.signal.aborted) return
      clearTimeout(this.deadline)
      this.release()
      this.online = true
      this.lastSeen = performance.now()
      this.heartbeat()
      this.timer = window.setInterval(() => this.heartbeat(), 1500)
      hooks.status()
    }
    this.wire.onclose = () => this.fail('Tu rival ha salido de la sala.')
    this.pc.onconnectionstatechange = () => {
      if (this.pc.connectionState === 'failed')
        this.fail(this.online ? 'Se perdió la conexión con tu rival.' : noRoute)
    }
  }

  private heartbeat() {
    const t = performance.now()
    if (t - this.lastSeen > 18000) return this.fail('Tu rival lleva demasiado tiempo sin responder.')
    this.send({ t: 'ping', at: Math.round(t) })
  }
  get interrupted() {
    return (
      this.online &&
      (this.pc.connectionState === 'disconnected' || performance.now() - this.lastSeen > 4500)
    )
  }
  private receive(data: unknown) {
    this.lastSeen = performance.now()
    if (data instanceof ArrayBuffer && data.byteLength === 8) {
      const packet = new DataView(data)
      this.hooks.input(packet.getUint32(0), packet.getUint32(4))
      return
    }
    if (typeof data !== 'string' || data.length > 512) return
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
    if (this.wire.readyState !== 'open') return
    try {
      if (this.wire.bufferedAmount > 64000)
        return this.fail('La conexión no da para más. Crea otra sala.')
      if (packet instanceof ArrayBuffer) this.wire.send(packet)
      else this.wire.send(JSON.stringify(packet))
    } catch {
      this.fail('Se perdió la conexión con tu rival.')
    }
  }
  input(frame: number, mask: number) {
    const packet = new DataView(new ArrayBuffer(8))
    packet.setUint32(0, frame)
    packet.setUint32(4, mask)
    this.send(packet.buffer)
  }

  private async description() {
    await this.pc.setLocalDescription()
    // Batch ICE candidates in a single offer/answer, never poll during play.
    if (this.pc.iceGatheringState !== 'complete')
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timeout)
          this.pc.onicegatheringstatechange = null
          resolve()
        }
        const timeout = setTimeout(done, 4500)
        this.pc.onicegatheringstatechange = () => {
          if (this.pc.iceGatheringState === 'complete') done()
        }
      })
    this.abort.signal.throwIfAborted()
    return this.pc.localDescription!.sdp
  }
  async connect() {
    const stop = this.abort.signal
    try {
      if (this.seat === 0) {
        const created = await signal('create', { sdp: await this.description() }, stop)
        this.id = created.id
        this.key = created.key
        this.waiting = true
        this.expires = Date.now() + 300000
        this.hooks.status()
        let failures = 0
        while (!stop.aborted) {
          if (Date.now() > this.expires) throw new RoomError('Se acabó el tiempo. Crea otra sala.')
          await new Promise((resolve) => setTimeout(resolve, document.hidden ? 4000 : 2100))
          stop.throwIfAborted()
          let answer
          try {
            answer = await signal('poll', { id: this.id, key: this.key }, stop)
            failures = 0
          } catch (e) {
            if (++failures >= 3 || (e instanceof RoomError && e.message === messages[404])) throw e
            continue
          }
          if (!answer.sdp) continue
          this.waiting = false
          this.hooks.status()
          await this.pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp })
          break
        }
      } else {
        const { sdp } = await signal('offer', { id: this.id }, stop)
        await this.pc.setRemoteDescription({ type: 'offer', sdp })
        await signal('answer', { id: this.id, sdp: await this.description() }, stop)
      }
      if (!this.online && !stop.aborted)
        this.deadline = window.setTimeout(() => this.fail(noRoute), 23000)
    } catch (err) {
      this.fail(err instanceof RoomError ? err.message : unavailable)
    }
  }
  private fail(reason: string) {
    if (this.abort.signal.aborted) return
    this.close()
    this.hooks.error(reason)
  }
  private release() {
    if (!this.key) return
    void signal('close', { id: this.id, key: this.key }).catch(() => {})
    this.key = ''
  }
  close() {
    if (this.abort.signal.aborted) return
    this.abort.abort()
    clearInterval(this.timer)
    clearTimeout(this.deadline)
    this.release()
    this.send({ t: 'bye' })
    this.wire.close()
    this.pc.close()
  }
}
