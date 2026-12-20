import { randomBytes, randomInt } from 'node:crypto'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')
const json = (status, data = {}) =>
  Response.json(data, {
    status,
    headers: { 'cache-control': 'private, no-store' },
  })
const validSDP = (s) =>
  typeof s === 'string' &&
  s.length < 16384 &&
  s.startsWith('v=0') &&
  /\nm=application /.test(s) &&
  !/\nm=(audio|video) /.test(s)

// Best-effort burst control for each warm function instance. No shared quota
// counters in Blob: a rejected attempt should not consume a storage operation.
function limiter() {
  const usage = new Map()
  let minute = -1
  return (req, op, now) => {
    const bucket = Math.floor(now / 60000)
    if (bucket !== minute) {
      minute = bucket
      usage.clear()
    }
    const ip = req.headers.get('x-real-ip') || 'local'
    if (!usage.has(ip) && usage.size >= 2048) return false
    const user = usage.get(ip) || { requests: 0, creates: 0 }
    usage.set(ip, user)
    return ++user.requests <= 120 && (op !== 'create' || ++user.creates <= 8)
  }
}

// Signalling only. A single conditional write reserves the second seat, even
// when two different function instances handle simultaneous joins.
export function rooms(store, now = Date.now) {
  const allow = limiter()
  return async (request) => {
    if (request.method !== 'POST') return json(405)
    const origin = request.headers.get('origin')
    if (!origin || new URL(request.url).origin !== origin) return json(403)
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415)
    if (+request.headers.get('content-length') > 24000) return json(413)
    const body = await request.text()
    if (body.length > 24000) return json(413)
    let data
    try {
      data = JSON.parse(body)
    } catch {
      return json(400)
    }
    const { op, id, key, sdp } = data ?? {}
    if (!allow(request, op, now())) return json(429)
    try {
      if (op === 'create' && validSDP(sdp)) {
        const id = code(),
          key = randomBytes(24).toString('hex')
        await store.write(id, { key, offer: sdp, expires: now() + 300000 })
        return json(201, { id, key })
      }
      if (
        !['offer', 'answer', 'poll', 'close'].includes(op) ||
        typeof id !== 'string' ||
        !/^[A-HJ-NP-Z2-9]{8}$/.test(id)
      )
        return json(400)
      const row = await store.read(id)
      if (!row || row.room.expires <= now()) return json(404)
      const { room, etag } = row
      if (op === 'offer' || op === 'answer') {
        if (room.answer) return json(409)
        if (op === 'offer') return json(200, { sdp: room.offer })
        if (!validSDP(sdp)) return json(400)
        await store.write(id, { ...room, answer: sdp }, etag)
        return json(200)
      }
      if (key !== room.key) return json(403)
      if (op === 'close') await store.remove(id)
      return json(200, op === 'poll' ? { sdp: room.answer } : {})
    } catch (error) {
      if (error.name === 'BlobPreconditionFailedError') return json(409)
      console.error('Room storage:', error.name)
      return json(503)
    }
  }
}
