import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, palette, rules } from '../src/content.ts'
import { interest, seba, sideB } from '../src/seba.ts'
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
test('Ten monthly listeners hits five times with compound interest, then the bonus expires', () => {
  const m = duel()
  const [p, target] = m.players
  p.energy = 100
  m.step([input([], ['super']), input()])
  assert.equal(p.energy, 0)
  const damage = []
  const beats = []
  for (let i = 0; i < rules.freezeSuper + rules.finisher + 120; i++) {
    const hp = target.hp
    m.step([input(), input()])
    if (hp !== target.hp) damage.push(hp - target.hp)
    for (const e of m.events) if (e.kind === 'groove') beats.push(e.force)
  }
  assert.deepEqual(beats, [0, 1, 2, 3, 4])
  assert.deepEqual(damage, [42, 44, 46, 49, 182])
  assert.equal(interest(6), interest(5))
  assert.equal(p.combo, 0)
  assert.equal(interest(p.combo), 1)
})
test('a vinyl record can hit, miss a crouch or be blocked without accruing interest', () => {
  for (const defense of [input(), input(['down']), input(['right'])]) {
    const m = duel()
    m.step([input([], ['special']), defense])
    let records = 0
    for (let i = 0; i < 100; i++) {
      m.step([input(), defense])
      records += m.events.filter((e) => e.kind === 'record').length
      if (defense.held.size) assert.equal(m.players[0].combo, 0)
    }
    assert.equal(records, 1)
    assert.equal(m.players[1].hp, rules.life - (defense.held.size ? 0 : 73))
  }
})

test('Side B keeps the initial direction, changes speed once and can be ducked or blocked', () => {
  for (const side of [0, 1])
    for (const defense of ['none', 'duck', 'guard']) {
      const m = new Match('versus', defaults(), [seba, seba])
      m.phase = 'playing'
      const p = m.players[side],
        t = m.players[1 - side]
      const dir = p.face
      const back = dir > 0 ? 'left' : 'right'
      const guard =
        defense === 'none' ? input() : input([defense === 'duck' ? 'down' : dir > 0 ? 'right' : 'left'])
      let records = 0,
        flight = 0
      for (let i = 0; i < 130; i++) {
        const cmd = i ? input() : input([back], ['special'])
        m.step(side ? [guard, cmd] : [cmd, guard])
        records += m.events.filter((e) => e.kind === 'record').length
        const shot = m.shots[0]
        if (!shot) continue
        assert.equal(shot.sideBAge, ++flight)
        assert.equal(shot.dx, dir * (flight <= sideB.leadIn ? sideB.slow : sideB.fast))
      }
      assert.ok(flight > sideB.leadIn)
      assert.equal(records, 1)
      assert.equal(m.shots.length, 0)
      assert.equal(t.hp, rules.life - (defense === 'none' ? seba.moves.slipper.power : 0))
    }
})
test('back plus special buffered during a jab keeps the limited pressing on release', () => {
  const m = duel()
  m.players[1].x = 209
  m.step([input([], ['jab']), input()])
  m.step([input(['left'], ['special']), input()])
  for (let n = 0; n < 10 && m.players[0].action?.key !== 'slipper'; n++) m.step([input(), input()])
  assert.equal(m.players[0].action?.key, 'slipper')
  assert.equal(m.players[0].action?.limited, true)
})
