import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { input, defaults, rules, churumbel } from '../src/content.ts'
import { roster } from '../src/roster.ts'

function duel(index: number, side: number, hp: number, distance = 72) {
  const fighters = [churumbel, churumbel]
  fighters[side] = roster[index]
  const m = new Match('versus', defaults(), fighters)
  m.phase = 'playing'
  m.players[0].x = 110
  m.players[1].x = 110 + distance
  m.players[side].energy = 100
  m.players[1 - side].hp = hp
  const keys = [input(), input()]
  keys[side] = input([], ['super'])
  m.step(keys)
  return m
}
const idle = [input(), input()]
for (const [i, profile] of roster.entries()) {
  test(
    profile.name + ' • early and last-hit KOs use the correct side, resolve once and clear the scene',
    () => {
      for (const side of [0, 1])
        for (const hp of [1, 300]) {
          const m = duel(i, side, hp)
          for (let j = 0; j < 175 && !m.finale; j++) m.step(idle)
          assert.ok(m.finale?.ko)
          assert.equal(m.finale.owner, side)
          assert.equal(m.phase, 'outro')
          assert.equal(m.winner, side)
          assert.equal(m.players[1 - side].hp, 0)
          assert.equal(
            m.players[side].combo,
            hp === 1 ? 1 : profile.moves.super.active / profile.moves.super.beat!,
          )
          const effects = []
          for (let j = 0; j < rules.outro; j++) {
            m.step(idle)
            effects.push(...m.events.map((e) => e.kind))
          }
          assert.equal(effects.filter((k) => k === 'climax').length, 1)
          assert.equal(effects.filter((k) => k === 'finish').length, 1)
          assert.equal(m.finale, undefined)
          assert.equal(m.round, 2)
          assert.equal(m.score[side], 1)
          assert.equal(m.players[1 - side].hp, rules.life)
        }
    },
  )
  test(
    profile.name + ' • a confirmed finisher holds the round clock and never duplicates damage',
    () => {
      const m = duel(i, 1, 1000)
      for (let n = 0; n < 160 && !m.finale; n++) m.step(idle)
      assert.ok(m.finale && !m.finale.ko)
      const { clock, tick } = m,
        hp = m.players[0].hp
      for (let n = 1; n < rules.finisher; n++) m.step(idle)
      assert.equal(m.clock, clock)
      assert.equal(m.tick, tick)
      for (let n = 0; n < 120; n++) m.step(idle)
      assert.equal(m.finale, undefined)
      assert.equal(m.phase, 'playing')
      assert.equal(m.players[0].hp, hp)
      assert.ok(m.clock < clock)
    },
  )
  test(profile.name + ' • no finisher on whiff, block or interrupted startup', () => {
    for (const mode of ['whiff', 'guard', 'interrupt']) {
      const m = duel(i, 0, 1000, mode === 'whiff' ? 450 : 62)
      for (let n = 0; n < 230; n++) {
        m.step([
          input(),
          mode === 'guard'
            ? input(['right'])
            : mode === 'interrupt' && n === 2
              ? input([], ['jab'])
              : input(),
        ])
        assert.equal(m.finale, undefined)
      }
      assert.equal(m.players[1].hp, 1000)
      if (mode === 'interrupt') assert.ok(m.players[0].hp < 1000)
    }
  })
}
test('a trade cannot award a cinematic victory to either side in a draw', () => {
  const m = new Match('versus', defaults())
  m.phase = 'playing'
  for (const p of m.players) {
    p.x = 200 + p.id * 64
    p.hp = 1
    p.energy = 100
  }
  m.step([input([], ['super']), input([], ['super'])])
  for (let i = 0; i < 60; i++) m.step(idle)
  assert.equal(m.phase, 'outro')
  assert.equal(m.winner, -1)
  assert.equal(m.finale, undefined)
  assert.deepEqual(m.score, [0, 0])
})
test('light, low and launching attacks carry different reaction and audio cues', () => {
  const forces = []
  for (const key of ['jab', 'kick', 'heavy'] as const) {
    const m = new Match('versus', defaults())
    m.phase = 'playing'
    m.players[0].x = 210
    m.players[1].x = 278
    m.step([input(key === 'kick' ? ['down'] : [], [key]), input()])
    for (let i = 0; i < churumbel.moves[key].start; i++) m.step(idle)
    const hit = m.events.find((e) => e.kind === 'hit')
    assert.equal(hit?.attack, key)
    assert.equal(m.players[1].reaction?.low, key === 'kick')
    forces.push(hit!.force!)
  }
  assert.ok(forces[0] < forces[1] && forces[1] < forces[2])
})
