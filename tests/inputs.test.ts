import assert from 'node:assert/strict'
import test from 'node:test'
import { Match } from '../src/combat.ts'
import { defaults, input, rules, churumbel } from '../src/content.ts'
import type { Button } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { comboButtons } from '../src/styles.ts'
import { encode, Rollback } from '../src/rollback.ts'

const idle = [input(), input()]
const tap = (...keys: Button[]) => input(keys, keys)
function duel(f = churumbel, gap = 59) {
  const m = new Match('versus', defaults(), [f, f])
  m.phase = 'playing'
  m.players[0].x = 220
  m.players[1].x = 220 + gap
  return m
}

test('Both sides can enter two follow-ups before contact for every signature', () => {
  for (const fighter of roster) {
    for (const side of [0, 1]) {
      const m = duel(fighter)
      const p = m.players[side]
      const route = p.style.route
      const hits = []
      let completed = 0
      for (let frame = 0; frame < 88; frame++) {
        const keys = [input(), input()]
        // Seba has four inputs. Add the fourth as the second jab starts.
        const index = [0, 1, 2, 7].indexOf(frame)
        const key = route[index]
        if (key) {
          const buttons = comboButtons[key]!.map((k) => (side && k === 'right' ? 'left' : k))
          keys[side] = tap(...buttons)
        }
        m.step(keys)
        for (const event of m.events) {
          if (event.kind === 'hit') hits.push(event.attack)
          if (event.kind === 'signature') completed++
        }
      }
      assert.deepEqual(hits, route, fighter.id)
      assert.equal(completed, 1, fighter.id)
      assert.equal(p.pending, undefined)
    }
  }
})

test('Overlapping lights are sequential even before hitstop, a fresh chord is a grab', () => {
  for (const id of ['aj', 'coca', 'juan']) {
    const m = duel(roster.find((f) => f.id === id)!)
    const p = m.players[0]
    const [first, second] = p.style.route
    m.step([tap(...comboButtons[first]!), input()])
    m.step([input(['jab', 'kick'], comboButtons[second]), input()])
    assert.equal(p.pending?.key, second)
    for (let i = 0; i < 18; i++) m.step(idle)
    assert.equal(p.action?.key, second)
  }
  const m = duel()
  m.step([tap('jab', 'kick'), input()])
  assert.equal(m.players[0].action?.key, 'grab')
})

test('A whiff, block or interruption drops pre-entered links without phantom attacks', () => {
  for (const outcome of ['miss', 'block', 'trade']) {
    const m = duel(churumbel, outcome === 'miss' ? 240 : 59)
    const p = m.players[0]
    const starts = []
    for (let i = 0; i < 65; i++) {
      const attack = [tap('jab'), tap('punch'), tap('jab', 'kick')][i] ?? input()
      const rival =
        outcome === 'block' ? input(['right']) : outcome === 'trade' && i === 0 ? tap('jab') : input()
      m.step([attack, rival])
      if (p.action?.age === 0) starts.push(p.action.key)
    }
    assert.deepEqual(starts, ['jab'], outcome)
    assert.equal(p.pending, undefined)
  }
})

test('The next attack remembers its own stance across hitstop and starts on the first free tick', () => {
  for (const down of [true, false]) {
    const m = duel()
    m.step([down ? tap('jab') : tap('down', 'jab'), input()])
    while (!m.freeze && m.tick < 12) m.step(idle)
    assert.ok(m.freeze)
    m.step([down ? tap('down', 'punch') : tap('punch'), input()])
    while (m.freeze) m.step(idle)
    m.step(idle)
    const a = m.players[0].action
    assert.equal(a?.key, 'punch')
    assert.equal(a?.age, 0)
    assert.equal(a?.low, down)
  }
})

test('Short jump and dash edges survive recovery, expire and never repeat from holding', () => {
  for (const delay of [rules.jumpBuffer - 1, rules.jumpBuffer]) {
    const m = duel()
    const p = m.players[0]
    p.guard = delay
    m.step([tap('up'), input()])
    for (let i = 0; i < delay; i++) m.step(idle)
    assert.equal(p.height > 0, delay < rules.jumpBuffer)
    for (let i = 0; i < 60; i++) m.step([input(['up']), input()])
    assert.equal(p.height, 0)
  }
  const m = duel(churumbel, 300)
  m.freeze = 3
  m.step([tap('right'), input()])
  m.step(idle)
  m.step([tap('right'), input()])
  m.step([input(['right']), input()])
  assert.equal(m.players[0].vx, rules.dashSpeed)
})

test('Delayed packets replay two buffered links, including hitstop, without extra hits', () => {
  const local = duel()
  const net = new Rollback(duel(), 1)
  const packets = []
  for (let i = 0; i < 55; i++) {
    const k = [tap('jab'), tap('punch'), tap('jab', 'kick')][i] ?? input()
    packets.push(encode(k))
    local.step([k, input()])
    assert.ok(net.advance(0))
    if (i >= 6) assert.ok(net.receive(i - 6, packets[i - 6]))
  }
  while (net.received < packets.length) assert.ok(net.receive(net.received, packets[net.received]))
  assert.ok(local.players[0].signatureTime)
  assert.deepEqual(net.match, local)
})
