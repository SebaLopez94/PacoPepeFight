import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { attachRelay } from '../server/relay.js'
import { memoryStore } from '../scripts/serve.mjs'

test('relay validates each seat and isolates simultaneous rooms', { timeout: 7000 }, async (t) => {
  const server = createServer()
  const store = memoryStore()
  const ws = attachRelay(server, store)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    for (const peer of ws.clients) peer.terminate()
    ws.close()
    server.close()
  })
  const host = '127.0.0.1:' + server.address().port
  const scope = 'liga:1:1:1'
  const room = { host, scope, joined: Date.now(), key: '1'.repeat(48), guest: '2'.repeat(48) }
  const first = 'AAAAAAAA',
    second = 'BBBBBBBB'
  store.write(first, room)
  store.write(second, room)
  const connect = async (id, seat, key, next = 0, game = scope) => {
    const peer = new WebSocket('ws://' + host + '/api/relay', { origin: 'http://' + host })
    await once(peer, 'open')
    peer.send(JSON.stringify({ id, seat, key, next, scope: game }))
    return peer
  }
  const rejected = await connect(first, 1, room.key)
  assert.equal((await once(rejected, 'close'))[0], 4003)
  const mismatched = await connect(first, 1, room.guest, 0, 'liga:1:1:2')
  assert.equal((await once(mismatched, 'close'))[0], 4003)
  const a = await connect(first, 0, room.key, 7)
  const b = await connect(second, 1, room.guest, 4)
  const receive = (peer) => once(peer, 'message').then(([raw]) => JSON.parse(raw.toString()))
  const ackA = receive(a),
    ackB = receive(b)
  const otherA = await connect(first, 1, room.guest, 3)
  const ackOtherA = receive(otherA)
  const otherB = await connect(second, 0, room.key, 1)
  const ackOtherB = receive(otherB)
  assert.deepEqual(await Promise.all([ackA, ackB, ackOtherA, ackOtherB]), [
    { next: 3 },
    { next: 1 },
    { next: 7 },
    { next: 4 },
  ])
  const data = receive(a)
  otherA.send('[7,20,1]')
  assert.deepEqual(await data, [7, 20, 1])
  const closed = once(otherA, 'close')
  a.terminate()
  assert.equal((await closed)[0], 4010)
  assert.equal(b.readyState, WebSocket.OPEN)
})
