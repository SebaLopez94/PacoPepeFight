import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, rules } from '../src/content.ts'
import { sprite } from '../src/animation.ts'
import { emilio, hydraulicBonus } from '../src/emilio.ts'
import { inflict, styles } from '../src/styles.ts'

function duel(gap = 58) {
  const match = new Match('versus', defaults(), [emilio, churumbel])
  match.phase = 'playing'
  match.players[0].x = 160
  match.players[1].x = 160 + gap
  return match
}
const idle = input()
test('A smoke ring can be avoided low or blocked, and has its own windup', () => {
  for (const [mode, guard] of [idle, input(['down']), input(['right'])].entries()) {
    const m = duel(241)
    m.step([input([], ['special']), guard])
    assert.equal(sprite(m.players[0], m), 'cigarette')
    for (let i = 0; i < emilio.moves.slipper.start; i++) m.step([idle, guard])
    assert.equal(sprite(m.players[0], m), 'smokeRing')
    assert.equal(m.shots.length, 1)
    for (let i = 0; i < 90; i++) m.step([idle, guard])
    assert.equal(m.players[1].hp, rules.life - (mode === 0 ? emilio.moves.slipper.power : 0))
  }
})
test('Hydraulics grant the extra meter once per unblocked hit', () => {
  for (const [button, move] of [
    [input(['right'], ['special']), emilio.moves.ram],
    [input(['down'], ['special']), emilio.moves.upper],
    [input(['jab', 'kick'], ['jab', 'kick']), emilio.moves.grab],
    [input([], ['jab']), emilio.moves.jab],
  ] as const) {
    const m = duel()
    m.step([button, idle])
    for (let i = 0; i < 60; i++) m.step([idle, idle])
    assert.equal(
      m.players[0].energy,
      Math.ceil(move.power / 5) + (move === emilio.moves.jab ? 0 : hydraulicBonus),
    )
  }
  const m = duel()
  const back = input(['right'])
  m.step([input(['right'], ['special']), back])
  for (let i = 0; i < 40; i++) m.step([idle, back])
  assert.equal(m.players[0].energy, 0)
})
test('Rubble lowers jump height by about a quarter, then expires', () => {
  const m = duel()
  m.players[1].condition = inflict(styles.emilio, undefined, false)
  const jump = input([], ['up'])
  m.step([jump, jump])
  const apex = [0, 0]
  for (let i = 0; i < 60; i++) {
    m.players.forEach((p, j) => (apex[j] = Math.max(apex[j], p.height)))
    m.step([idle, idle])
  }
  assert.ok(Math.abs(apex[1] / apex[0] - 0.75) < 0.01)
  for (let i = 0; i < 180; i++) m.step([idle, idle])
  m.step([jump, jump])
  assert.equal(m.players[1].vy, m.players[0].vy)
})
test('All four confirmed bass hits align with 180 BPM, including hit stop', () => {
  const m = duel(100)
  m.players[0].energy = 100
  m.step([input([], ['super']), idle])
  const beats: number[] = []
  for (let i = 0; i < 155; i++) {
    m.step([idle, idle])
    if (m.events.some((e) => e.kind === 'kickDrum')) {
      assert.ok(m.events.some((e) => e.kind === 'hit'))
      beats.push(i)
    }
    if (m.finale) break
  }
  assert.deepEqual(
    beats.map((t) => t - beats[0]),
    [0, 20, 40, 60],
  )
  assert.ok(m.finale)
})
