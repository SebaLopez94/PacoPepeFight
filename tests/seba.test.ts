import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, palette, rules } from '../src/content.ts'
import { interest, seba } from '../src/seba.ts'
import { Selection, roster } from '../src/roster.ts'

function duel() {
  const m = new Match('versus', defaults(), [seba, churumbel])
  m.phase = 'playing'
  m.players[0].x = 150
  m.players[1].x = 290
  return m
}
test('Seba is selectable on either side, with a second haori for mirrors', () => {
  const draft = new Selection()
  draft.reset('cpu')
  for (let i = 0; i < roster.indexOf(seba); i++) draft.cycleOpponent()
  assert.equal(draft.picks[1], seba)
  assert.equal(palette([churumbel, seba], 1), 'seba')
  assert.equal(palette([seba, seba], 1), 'sebaJade')
  const partial = new Selection([churumbel, seba])
  partial.reset('training')
  partial.cycleOpponent()
  assert.equal(partial.picks[1], seba)
  partial.cycleOpponent()
  assert.equal(partial.picks[1], churumbel)
})
test('S&P 500 hits five times with compound interest, then the bonus expires', () => {
  const m = duel()
  const [p, target] = m.players
  p.energy = 100
  m.step([input([], ['super']), input()])
  assert.equal(p.energy, 0)
  const damage = []
  for (let i = 0; i < rules.freezeSuper + rules.finisher + 120; i++) {
    const hp = target.hp
    m.step([input(), input()])
    if (hp !== target.hp) damage.push(hp - target.hp)
  }
  assert.deepEqual(damage, [42, 44, 46, 49, 182])
  assert.equal(interest(6), interest(5))
  assert.equal(p.combo, 0)
  assert.equal(interest(p.combo), 1)
})
test('a kanji can hit, miss a crouch or be blocked without accruing interest', () => {
  for (const defense of [input(), input(['down']), input(['right'])]) {
    const m = duel()
    m.step([input([], ['special']), defense])
    let coins = 0
    for (let i = 0; i < 100; i++) {
      m.step([input(), defense])
      coins += m.events.filter((e) => e.kind === 'coin').length
      if (defense.held.size) assert.equal(m.players[0].combo, 0)
    }
    assert.equal(coins, 1)
    assert.equal(m.players[1].hp, rules.life - (defense.held.size ? 0 : 73))
  }
})
