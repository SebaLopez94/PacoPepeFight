import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, arenas, rules } from '../src/core/content.ts'
import { roster } from '../src/ui/roster.ts'
import { ComboReadout, blockLine, comboLine, loserLine, roundLine, side } from '../src/render/ringside.ts'

test('the combo readout survives recovery, expires on game ticks and clears on a new hit', () => {
  const match = new Match('training', defaults())
  const p = match.players[0]
  const count = new ComboReadout()
  p.combo = 4
  count.update(p, 14)
  p.combo = 0
  count.update(p, 71)
  assert.equal(count.hits, 4)
  assert.equal(p.combo, 0)
  count.update(p, 74)
  assert.equal(count.hits, 0)
  p.combo = 2
  count.update(p, 75)
  p.combo = 1
  count.update(p, 76)
  assert.equal(count.hits, 0)
})

test('personal captions and excuses cover every fighter, including mirror matches', () => {
  const lines = new Set<string>()
  for (const [i, f] of roster.entries()) {
    const m = new Match('cpu', defaults(), [f, roster[(i + 1) % roster.length]])
    const p = m.players[0]
    m.winner = 1
    assert.equal(side(m, 1), 'CPU')
    assert.equal(side(m, 0), 'J1')
    lines.add(loserLine(m))
    lines.add(comboLine(p, 3))
    lines.add(blockLine(p))
    const mirror = new Match('versus', defaults(), [f, f])
    mirror.winner = 0
    assert.notEqual(loserLine(mirror), loserLine(m))
  }
  assert.equal(lines.size, roster.length * 3)
})

test('timer, draw, perfect round and narrow win override venue commentary', () => {
  const m = new Match('versus', defaults())
  const line = () => roundLine(m, 'bar')
  const draw = line()
  m.winner = 0
  assert.match(line(), /Perfecto/)
  m.players[0].hp = rules.life / 2
  assert.equal(new Set(arenas.map((a) => roundLine(m, a.image))).size, arenas.length)
  m.players[0].hp = 1
  assert.match(line(), /soplas/)
  m.clock = 0
  assert.match(line(), /pitao/)
  m.winner = -1
  assert.notEqual(line(), draw)
})

test('a blocked jab announces the defence and leaves health intact', () => {
  const m = new Match('training', defaults())
  const [a, b] = m.players
  a.x = 260
  b.x = 311
  for (let n = 0; n < 8; n++) m.step([n === 0 ? input([], ['jab']) : input(), input(['right'])])
  assert.equal(b.label, blockLine(b))
  assert.equal(b.hp, rules.life)
  assert.ok(b.guard)
})
