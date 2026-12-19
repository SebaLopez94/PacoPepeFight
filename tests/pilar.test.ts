import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, palette, rules } from '../src/content.ts'
import { pilar } from '../src/pilar.ts'
import { roster } from '../src/roster.ts'

function duel() {
  const m = new Match('versus', defaults(), [pilar, churumbel])
  m.phase = 'playing'
  m.players[0].x = 150
  m.players[1].x = 280
  return m
}

test('Pilar has her own palette and smaller standing hurtbox', () => {
  const [teacher, opponent] = duel().players
  assert.ok(roster.includes(pilar))
  assert.equal(palette([pilar, pilar], 1), 'pilarMint')
  assert.ok(teacher.hurtbox.h < opponent.hurtbox.h)
})

test('every third block rings the bell and awards energy, capped at 100', () => {
  const m = duel()
  const p = m.players[0]
  for (let i = 1; i <= 6; i++) {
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

test('the paper plane hits standing targets, misses crouches and can be guarded', () => {
  for (const stance of [input(), input(['down']), input(['right'])]) {
    const m = duel()
    m.step([input([], ['special']), stance])
    for (let i = 0; i < 45; i++) m.step([input(), stance])
    assert.equal(m.players[1].hp, rules.life - (stance.held.size ? 0 : pilar.moves.slipper.power))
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
