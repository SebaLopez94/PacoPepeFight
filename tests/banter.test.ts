import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { exchange } from '../src/banter.ts'
import { input, defaults, rules } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { seba } from '../src/seba.ts'
import { pilar } from '../src/pilar.ts'

const taunt = input([], ['taunt'])
function wait(m: Match, n: number) {
  for (let i = 0; i < n; i++) m.step([input(), input()])
}
test('every pairing has distinct dialogue, followed by six personal lines per fighter', () => {
  const texts = new Set<string>()
  for (const first of roster) {
    assert.equal(first.taunts.length, 6)
    for (const text of first.taunts) texts.add(text)
    for (const second of roster) {
      const pair = exchange(first.id, second.id)!
      assert.ok(pair)
      for (const text of pair) texts.add(text)
      const m = new Match('training', defaults(), [first, second])
      // Juan only joins a conversation when he has lost his patience.
      for (const p of m.players) if (p.profile.id === 'juan') p.temper = 2000
      m.step([taunt, input()])
      const [a, b] = m.players
      assert.equal(a.speech, pair[0])
      assert.equal(b.speechTime, 0)
      wait(m, Math.round(rules.hz * 1.35))
      assert.equal(b.speech, pair[1])
      assert.ok(a.speechTime > 0 && b.speechTime > 0)
      assert.equal(b.action, undefined)
      for (const line of [...first.taunts, pair[0]]) {
        wait(m, 180)
        m.step([taunt, input()])
        assert.equal(a.speech, line)
      }
    }
  }
  assert.equal(texts.size, roster.length * (6 + roster.length * 2))
  for (const line of texts) assert.ok(line.split('\n').length <= 2)
})
test('either side can open, a manual reply consumes the pending comeback', () => {
  const m = new Match('training', defaults(), [pilar, seba])
  m.step([input(), taunt])
  wait(m, 20)
  m.step([taunt, input()])
  assert.equal(m.players[0].speech, exchange('seba', 'pilar')![1])
  const duration = m.players[0].speechTime
  wait(m, 75)
  assert.equal(m.players[0].speechTime, duration - 75)
  m.step([taunt, input()])
  assert.equal(m.players[0].speech, exchange('pilar', 'seba')![0])
})
test('an automatic reply never interrupts an attack or consumes input', () => {
  const m = new Match('training', defaults(), [seba, pilar])
  m.step([taunt, input()])
  wait(m, 80)
  m.step([input(), input([], ['punch'])])
  assert.equal(m.players[1].speech, exchange('seba', 'pilar')![1])
  assert.equal(m.players[1].action?.key, 'punch')
})
test('a new taunt cancels an unanswered setup, and replies cannot spill into a new round', () => {
  const m = new Match('versus', defaults(), [seba, pilar])
  m.phase = 'playing'
  m.step([taunt, input()])
  wait(m, 50)
  m.step([taunt, input()])
  wait(m, 40)
  assert.equal(m.players[1].speechTime, 0)
  m.clock = 1
  m.step([input(), taunt])
  wait(m, rules.outro + rules.intro + 100)
  assert.equal(m.round, 2)
  assert.equal(m.players[0].speechTime, 0)
  m.step([taunt, input()])
  assert.equal(m.players[0].speech, seba.taunts[1])
})
