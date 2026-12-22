import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat/combat.ts'
import { input, defaults } from '../src/core/content.ts'
import { roster } from '../src/ui/roster.ts'
import { encode, Rollback, predictionLimit } from '../src/online/rollback.ts'

test('two delayed peers agree with offline simulation, including effects and score', () => {
  for (let pair = 0; pair < roster.length; pair += 2) {
    const rules = { ...defaults(), seconds: 12, wins: 1 }
    const match = () => new Match('versus', rules, roster.slice(pair, pair + 2))
    const local = match()
    const clients = [new Rollback(match(), 0), new Rollback(match(), 1)]
    const expected = [],
      outputs = [[], []]
    const packets = []
    for (let i = 0; i < 2000 && local.phase !== 'finished'; i++) {
      const both = [0, 1].map((side) => {
        const n = i + side * 13
        const held = n % 61 < 27 ? [side ? 'left' : 'right'] : []
        const taps =
          n % 41 === 0
            ? ['special']
            : n % 57 === 0
              ? ['taunt']
              : n % 19 === 0
                ? ['punch']
                : n % 29 === 0
                  ? ['kick']
                  : []
        return input([...held, ...taps], taps)
      })
      local.step(both)
      expected.push(...local.events)
      packets.push(both.map(encode))
      for (const client of clients) {
        const deliver = (f) => assert.ok(client.receive(f, packets[f][1 - client.seat]))
        if (client.seat === 0 && i % 10 === 0) while (client.received <= i) deliver(client.received)
        assert.ok(client.advance(packets[i][client.seat]))
        if (client.seat === 1 && i >= 6) deliver(i - 6)
        outputs[client.seat].push(...client.drain())
      }
    }
    for (const c of clients) {
      while (c.received < packets.length)
        assert.ok(c.receive(c.received, packets[c.received][1 - c.seat]))
      outputs[c.seat].push(...c.drain())
      assert.deepEqual(outputs[c.seat], expected)
      assert.deepEqual(c.match, local)
      assert.equal(c.finished, local.phase === 'finished')
    }
  }
})

test('prediction stops at the limit and resumes on ordered inputs', () => {
  const net = new Rollback(new Match('versus', defaults()), 0)
  assert.equal(net.receive(1, 0), false)
  assert.equal(net.receive(0, 0xffffffff), false)
  for (let i = 0; i < predictionLimit; i++) assert.ok(net.advance(0))
  assert.equal(net.advance(0), false)
  assert.ok(net.receive(0, encode(input(['jab'], ['jab']))))
  assert.equal(net.receive(0, 0), false)
  assert.ok(net.advance(0))
})
