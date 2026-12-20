import test from 'node:test'
import assert from 'node:assert/strict'
import { rooms } from '../server/rooms.js'
import { memoryStore } from '../scripts/serve.mjs'

const sdp = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'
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

test('one guest wins a simultaneous join, host key is never shared', async () => {
  const { send } = setup()
  const { id, key } = await (await send('create', { sdp })).json()
  assert.match(id, /^[A-HJ-NP-Z2-9]{8}$/)
  assert.deepEqual(await (await send('offer', { id })).json(), { sdp })
  assert.equal((await send('poll', { id })).status, 403)
  assert.equal((await send('close', { id, key: 'wrong' })).status, 403)
  assert.deepEqual(await (await send('poll', { id, key })).json(), {})
  const answers = await Promise.all([send('answer', { id, sdp }), send('answer', { id, sdp })])
  assert.deepEqual(answers.map((r) => r.status).sort(), [200, 409])
  assert.equal((await send('offer', { id })).status, 409)
  assert.deepEqual(await (await send('poll', { id, key })).json(), { sdp })
  assert.equal((await send('close', { id, key })).status, 200)
  assert.equal((await send('offer', { id })).status, 404)
})
test('invalid input, foreign origin and expired invitations are rejected', async () => {
  const { send, expire } = setup()
  assert.equal((await send('create', { sdp }, 'https://elsewhere.test')).status, 403)
  assert.equal((await send('create', { sdp: 'hello' })).status, 400)
  assert.equal((await send('create', { sdp: sdp + 'm=audio 9\r\n' })).status, 400)
  assert.equal((await send('offer', { id: '../oops' })).status, 400)
  const { id } = await (await send('create', { sdp })).json()
  expire()
  assert.equal((await send('offer', { id })).status, 404)
})

test('burst control rejects extra creates and resets after the window', async () => {
  const { send, expire } = setup()
  for (let i = 0; i < 8; i++) assert.equal((await send('create', { sdp })).status, 201)
  assert.equal((await send('create', { sdp })).status, 429)
  expire()
  assert.equal((await send('create', { sdp })).status, 201)
})
