import test from 'node:test'
import assert from 'node:assert/strict'
import { rooms } from '../server/rooms.js'
import { memoryStore } from '../scripts/serve.mjs'

const version = 2
const origin = 'https://test.example'
function setup() {
  let now = Date.now()
  const handler = rooms(memoryStore(), () => now)
  return {
    expire: () => (now += 300001),
    send: (op, data = {}, site = origin) =>
      handler(
        new Request(origin + '/api/rooms', {
          method: 'POST',
          headers: { origin: site, 'content-type': 'application/json' },
          body: JSON.stringify({ op, ...data }),
        }),
      ),
  }
}

test('one guest wins a simultaneous join; lost responses can be retried by the same guest', async () => {
  const { send } = setup()
  const { id, key } = await (await send('create', { version })).json()
  assert.match(id, /^[A-HJ-NP-Z2-9]{8}$/)
  assert.equal((await send('poll', { id })).status, 403)
  assert.equal((await send('close', { id, key: 'wrong' })).status, 403)
  assert.deepEqual(await (await send('poll', { id, key })).json(), { joined: false })
  const claims = ['a'.repeat(48), 'b'.repeat(48)]
  const attempts = await Promise.all(claims.map((guest) => send('join', { id, guest })))
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409])
  const guest = claims[attempts.findIndex((r) => r.ok)]
  assert.deepEqual(await (await send('join', { id, guest })).json(), {})
  assert.equal((await send('poll', { id, key: guest })).status, 403)
  assert.deepEqual(await (await send('poll', { id, key })).json(), { joined: true })
  assert.equal((await send('close', { id, key })).status, 200)
  assert.equal((await send('join', { id, guest })).status, 404)
})
test('invalid input, foreign origin and expired invitations are rejected', async () => {
  const { send, expire } = setup()
  assert.equal((await send('create', { version }, 'https://elsewhere.test')).status, 403)
  assert.equal((await send('create', { version: 1 })).status, 400)
  assert.equal((await send('join', { id: '../oops' })).status, 400)
  const { id } = await (await send('create', { version })).json()
  assert.equal((await send('join', { id, guest: 'short' })).status, 400)
  expire()
  assert.equal((await send('join', { id, guest: 'a'.repeat(48) })).status, 404)
})
test('burst control rejects extra creates and resets after the window', async () => {
  const { send, expire } = setup()
  for (let i = 0; i < 8; i++) assert.equal((await send('create', { version })).status, 201)
  assert.equal((await send('create', { version })).status, 429)
  expire()
  assert.equal((await send('create', { version })).status, 201)
})

test('a different game, version or host cannot consume another invitation', async () => {
  const api = rooms(memoryStore())
  const call = (host, body) =>
    api(
      new Request(host + '/api/rooms', {
        method: 'POST',
        headers: { origin: host, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    )
  const scope = 'liga:1:1:2'
  const { id } = await (await call(origin, { op: 'create', version, scope })).json()
  const join = { op: 'join', id, scope, guest: 'd'.repeat(48) }
  assert.equal((await call(origin, { ...join, scope: 'liga:1:1:1' })).status, 404)
  assert.equal((await call(origin, { ...join, scope: 'paco:1:1:2' })).status, 404)
  assert.equal((await call(origin, { ...join, scope: 'liga:1:2:2' })).status, 404)
  assert.equal((await call(origin, { ...join, scope: 'liga:1:3:2' })).status, 404)
  assert.equal((await call(origin, { ...join, scope: 'liga:1:4:2' })).status, 400)
  assert.equal((await call('https://another.example', join)).status, 404)
  assert.equal((await call(origin, join)).status, 200)
})

test('poll and close belong to the same game and revision as the invite', async () => {
  const { send } = setup()
  const scope = 'liga:1:1:3'
  const { id, key } = await (await send('create', { version, scope })).json()
  for (const op of ['poll', 'close']) {
    assert.equal((await send(op, { id, key, scope: 'liga:1:1:2' })).status, 404)
    assert.equal((await send(op, { id, key, scope })).status, 200)
  }
})
test('room body limits count UTF-8 bytes even for a stream without a declared length', async () => {
  const data = new TextEncoder().encode(JSON.stringify({ op: 'create', version, text: 'ñ'.repeat(260) }))
  const body = new ReadableStream({
    start(c) {
      c.enqueue(data.slice(0, 200))
      c.enqueue(data.slice(200))
      c.close()
    },
  })
  const req = new Request(origin + '/api/rooms', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body,
    duplex: 'half',
  })
  assert.equal((await rooms(memoryStore())(req)).status, 413)
})
