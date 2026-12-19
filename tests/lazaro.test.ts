import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, palette, rules } from '../src/content.ts'
import { lazaro, travelBonus } from '../src/lazaro.ts'
import { roster } from '../src/roster.ts'

function duel(distance = 80) {
  const match = new Match('versus', defaults(), [lazaro, churumbel])
  match.phase = 'playing'
  match.players[0].x = 160
  match.players[1].x = 160 + distance
  return match
}
test('Lázaro is taller, has longer kicks and uses violet for a mirror', () => {
  const [a, b] = duel().players
  assert.ok(roster.includes(lazaro))
  assert.equal(palette([lazaro, lazaro], 1), 'lazaroViolet')
  assert.ok(a.hurtbox.h > b.hurtbox.h)
  assert.ok(a.moves.kick.reach > b.moves.kick.reach)
})
test('Culo inquieto pays once on landing on either side and respects the cap', () => {
  const m = duel()
  const [a, b] = m.players
  for (const dir of ['right', 'left'] as const) {
    const before = a.energy
    m.step([input([dir], ['up']), input()])
    for (let i = 0; i < 60; i++) {
      if (a.height) assert.equal(a.energy, before)
      m.step([input(), input()])
    }
    assert.equal(a.x > b.x, dir === 'right')
    assert.equal(a.energy, Math.min(before + travelBonus, 100))
    a.energy = 98
  }
  assert.equal(a.trips, 2)
})
test('a short jump and a jump interrupted by a hit cannot grant a trip', () => {
  for (const distance of [60, 220]) {
    const m = duel(distance)
    m.step([input(['right'], ['up']), distance === 60 ? input(['down'], ['special']) : input()])
    for (let i = 0; i < 90; i++) m.step([input(), input()])
    const a = m.players[0]
    assert.equal(a.hp < rules.life, distance === 60)
    assert.equal(a.trips, 0)
    assert.equal(a.takeoffSide, 0)
  }
})
test('the drone can be dodged or blocked and never follows a crouching target', () => {
  for (const stance of [input(), input(['down']), input(['right'])]) {
    const m = duel(185)
    m.step([input([], ['special']), stance])
    for (let i = 0; i < 130; i++) m.step([input(), stance])
    assert.equal(m.players[1].hp, rules.life - (stance.held.size ? 0 : lazaro.moves.slipper.power))
    assert.equal(m.shots.length, 0)
  }
})
