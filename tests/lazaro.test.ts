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
test('the diving drone punishes crouch but can be jumped or blocked on either side', () => {
  for (const index of [0, 1]) {
    for (const defense of ['duck', 'guard', 'jump']) {
      const m = new Match('versus', defaults(), [lazaro, lazaro])
      m.phase = 'playing'
      m.players[0].x = 180
      m.players[1].x = 390
      const victim = m.players[1 - index]
      const dir = m.players[index].face
      let previous = 98
      let tagged = false
      for (let tick = 0; tick < 160; tick++) {
        const cmd = tick ? input() : input([dir > 0 ? 'left' : 'right'], ['special'])
        const defend =
          defense === 'duck'
            ? input(['down'])
            : defense === 'guard'
              ? input([dir > 0 ? 'right' : 'left'])
              : input([], tick === 36 ? ['up'] : [])
        m.step(index ? [defend, cmd] : [cmd, defend])
        const shot = m.shots[0]
        if (shot) {
          const altitude = rules.ground - shot.y
          assert.ok(altitude <= previous && altitude >= 23)
          assert.equal(shot.dx, dir * 4.2)
          assert.equal(shot.sideBAge, undefined)
          previous = altitude
        }
        if (m.events.some((e) => e.kind === 'hit')) {
          assert.equal(victim.reaction?.response, 'leg')
          assert.equal(victim.condition?.kind, 'spam')
          tagged = true
        }
      }
      assert.equal(previous, 23)
      assert.equal(m.shots.length, 0)
      assert.equal(tagged, defense === 'duck')
      assert.equal(victim.hp, rules.life - (defense === 'duck' ? 76 : 0))
    }
  }
})

test('queued diving drone remembers back after release', () => {
  const m = duel(52)
  m.step([input([], ['jab']), input()])
  m.step([input(['left'], ['special']), input()])
  for (let i = 0; i < 10 && m.players[0].action?.key !== 'slipper'; i++) m.step([input(), input()])
  assert.equal(m.players[0].action?.diving, true)
})

test('five cabaret hits follow the brass accents and retain the original total damage', () => {
  const m = duel(138)
  m.players[0].energy = 100
  const beats = []
  for (let tick = 0; tick < 170 && !m.finale; tick++) {
    m.step([input([], tick ? [] : ['super']), input()])
    const accent = m.events.find((e) => e.kind === 'cabaret')
    if (accent) {
      beats.push(accent.force)
      assert.ok(m.events.some((e) => e.kind === 'hit' && e.attack === 'super'))
    }
  }
  assert.deepEqual(beats, [0, 1, 2, 3, 4])
  assert.equal(m.players[1].hp, rules.life - 338)
  assert.equal(m.finale?.ko, false)
})
