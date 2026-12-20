import limits from '../contracts/limits.json' with { type: 'json' }
import { WebSocketServer, WebSocket } from 'ws'

// Authenticate before pairing. No per-frame data in Blob or credentials in URLs.
export function attachRelay(server, store) {
  const waiting = new Map()
  const active = new Map()
  const upgrades = new Map()
  let minute = -1
  const wss = new WebSocketServer({
    server,
    maxPayload: 768,
    perMessageDeflate: false,
    verifyClient({ origin, req }) {
      const current = Math.floor(Date.now() / 60000)
      if (current !== minute) {
        minute = current
        upgrades.clear()
      }
      const ip = req.headers['x-real-ip'] || req.socket.remoteAddress
      const attempts = (upgrades.get(ip) || 0) + 1
      if (attempts > 60 || (!upgrades.has(ip) && upgrades.size >= 2048)) return false
      upgrades.set(ip, attempts)
      return (
        !!req.headers.host &&
        (origin === 'https://' + req.headers.host ||
          (origin === 'http://' + req.headers.host && /^127\.0\.0\.1:\d+$/.test(req.headers.host)))
      )
    },
  })
  wss.on('connection', (socket, req) => {
    let expiry
    let mate,
      slot,
      authenticating = false
    const timeout = setTimeout(() => socket.close(4010), 12000)
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearTimeout(timeout)
      clearTimeout(expiry)
      if (slot && waiting.get(slot)?.socket === socket) waiting.delete(slot)
      if (slot && active.get(slot) === socket) active.delete(slot)
      if (mate?.readyState === WebSocket.OPEN) mate.close(4010)
    })
    let start = Date.now(),
      packets = 0
    socket.on('message', (raw, binary) => {
      if (Date.now() - start >= 1000) {
        start = Date.now()
        packets = 0
      }
      if (++packets > 180 || binary) return socket.close(4003)
      if (!mate) {
        if (authenticating) return socket.close(4003)
        authenticating = true
        void join(raw.toString()).catch(() => socket.close(4010))
        return
      }
      if (mate.readyState !== WebSocket.OPEN || mate.bufferedAmount > 64000) return socket.close(4010)
      mate.send(raw, { binary: false })
    })

    async function join(data) {
      let auth
      try {
        auth = JSON.parse(data)
      } catch {
        return socket.close(4003)
      }
      const { id, seat, key, next } = auth ?? {}
      if (
        typeof id !== 'string' ||
        !/^[A-HJ-NP-Z2-9]{8}$/.test(id) ||
        (seat !== 0 && seat !== 1) ||
        typeof key !== 'string' ||
        !/^[a-f0-9]{48}$/.test(key) ||
        !Number.isSafeInteger(next) ||
        next < 0
      )
        return socket.close(4003)
      const row = await store.read(id)
      if (socket.readyState !== WebSocket.OPEN) return
      if (
        !row?.room.joined ||
        row.room.host !== req.headers.host ||
        typeof auth.scope !== 'string' ||
        row.room.scope !== auth.scope ||
        Date.now() - row.room.joined >= limits.sessionMs ||
        key !== (seat === 0 ? row.room.key : row.room.guest)
      )
        return socket.close(4003)
      expiry = setTimeout(() => socket.close(4003), row.room.joined + limits.sessionMs - Date.now())
      slot = id + seat
      const other = waiting.get(id + (1 - seat))
      if (waiting.has(slot) || active.has(slot)) return socket.close(4010)
      if (!other || other.socket.readyState !== WebSocket.OPEN) {
        waiting.set(slot, { socket, next, link })
        return
      }
      waiting.delete(id + (1 - seat))
      other.link(socket, next)
      link(other.socket, other.next)
    }
    function link(remote, next) {
      mate = remote
      active.set(slot, socket)
      clearTimeout(timeout)
      socket.send(JSON.stringify({ next }))
    }
  })
  return wss
}
