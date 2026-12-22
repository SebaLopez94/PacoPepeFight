import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel } from './helpers/duel.ts'
import { input, churumbel, rules } from '../src/core/content.ts'
import { pilar } from '../src/fighters/pilar.ts'

function duel() {
  return startDuel({ left: 150, gap: 130, fighters: [pilar, churumbel] })
}

test('Pilar has a smaller standing hurtbox than Churumbel', () => {
  const [teacher, opponent] = duel().players
  assert.ok(teacher.hurtbox.h < opponent.hurtbox.h)
})

test('every third block rings the bell and awards energy, capped at 100', () => {
  const m = duel()
  const p = m.players[0]
  for (let i = 1; i <= 6; i++) {
    // Drop guard between volleys. Six uninterrupted blocks now break it.
    for (let tick = 0; p.guardWear && tick < 450; tick++) m.step([input(), input()])
    assert.equal(p.guardWear, 0)
    if (i === 4) p.energy = 95
    let bells = 0
    for (let j = 0; j < 65; j++) {
      m.step([input(['left']), input([], j ? [] : ['special'])])
      bells += m.events.filter(e => e.kind === 'bell').length
    }
    assert.equal(p.hp, rules.life)
    assert.equal(p.warnings, i % 3)
    assert.equal(bells, i % 3 ? 0 : 1)
    assert.equal(p.energy, [0, 0, 20, 95, 95, 100][i - 1])
  }
})


test('irregular verbs cost a full meter and land three words and a final grade', () => {
  const m = duel()
  const [teacher, target] = m.players
  teacher.energy = 100
  m.step([input([], ['super']), input()])
  const damage = []
  for (let i = 0; i < 150; i++) {
    const hp = target.hp
    m.step([input(), input()])
    if (target.hp !== hp) damage.push(hp - target.hp)
  }
  assert.deepEqual(damage, [63, 63, 63, 172])
  assert.equal(teacher.energy, 0)
})
