import { randomBytes, randomInt } from 'node:crypto'

import limits from '../contracts/limits.json' with { type: 'json' }
import schema from '../contracts/game.schema.json' with { type: 'json' }

const { gameId, engineVersion, balanceVersion, contentVersion } = schema.properties
const slug = new RegExp(gameId.pattern)
const legacyScope = 'paco:1:1:1'
function validScope(scope) {
  if (typeof scope !== 'string') return false
  const parts = scope.split(':')
  const [id, engine, balance, revision] = parts
  const compatible = parts.length === 4 || (parts.length === 5 && /^[a-f0-9]{64}$/.test(parts[4]))
  return (
    compatible &&
    slug.test(id) &&
    engine === engineVersion.const &&
    balanceVersion.enum.some((v) => balance === String(v)) &&
    /^[1-9][0-9]*$/.test(revision) &&
    Number(revision) >= contentVersion.minimum &&
    Number(revision) <= contentVersion.maximum
  )
}

// Count bytes as they arrive, including requests without Content-Length.
async function readOperation(request) {
  if (!request.body) return
  const reader = request.body.getReader()
  const buffer = new Uint8Array(limits.roomBytes)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > buffer.length) {
        void reader.cancel().catch(() => {})
        return
      }
      buffer.set(value, length)
      length += value.length
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)))
  } finally {
    reader.releaseLock()
  }
}

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')
const json = (status, data = {}) =>
  Response.json(data, {
    status,
    headers: { 'cache-control': 'private, no-store' },
  })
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
    return op === 'create' ? ++user.creates <= 8 : ++user.requests <= 120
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
    if (!allow(request, 'request', now())) return json(429)
    if (+request.headers.get('content-length') > limits.roomBytes) return json(413)
    if (!request.body) return json(400)
    let data
    try {
      data = await readOperation(request)
      if (data === undefined) return json(413)
    } catch {
      return json(400)
    }

    const { op, id, key, guest, version } = data ?? {}
    if (op === 'create' && !allow(request, op, now())) return json(429)
    const scope = data?.scope ?? legacyScope
    if (!validScope(scope)) return json(400)
    const host = new URL(request.url).host
    try {
      if (op === 'create') {
        if (version !== 2) return json(400)
        const id = code(),
          key = randomBytes(24).toString('hex')
        await store.write(id, { version, key, scope, host, expires: now() + limits.inviteMs })
        return json(201, { id, key })
      }
      if (
        !['join', 'poll', 'close'].includes(op) ||
        typeof id !== 'string' ||
        !/^[A-HJ-NP-Z2-9]{8}$/.test(id)
      )
        return json(400)
      const row = await store.read(id)
      if (!row || row.room.version !== 2) return json(404)
      const { room, etag } = row
      if (room.host !== host || room.scope !== scope) return json(404)
      if (room.joined && now() >= room.joined + limits.sessionMs) return json(404)
      if (op === 'join') {
        if (typeof guest !== 'string' || !/^[a-f0-9]{48}$/.test(guest)) return json(400)
        if (room.joined) return json(guest === room.guest ? 200 : 409)
        if (room.expires <= now()) return json(404)
        if (!etag) return json(503)
        await store.write(id, { ...room, guest, joined: now() }, etag)
        return json(200)
      }
      if (key !== room.key) return json(403)
      if (op === 'close') {
        await store.remove(id)
        return json(200)
      }
      if (!room.joined && room.expires <= now()) return json(404)
      return json(200, { joined: !!room.joined })
    } catch (error) {
      if (error.name === 'BlobPreconditionFailedError') return json(409)
      console.error('Room storage:', error.name)
      return json(503)
    }
  }
}
