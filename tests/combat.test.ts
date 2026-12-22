import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel, frames } from './helpers/duel.ts'
import { Match } from '../src/combat/combat.ts'
import { releaseFrame } from '../src/combat/exchanges.ts'
import { input, defaults, rules, moves } from '../src/core/content.ts'

function duel(distance = 60) {
  return startDuel({ left: 100, gap: distance })
}
test('both players hit simultaneously at the first active frame', () => {
  const m = duel()
  frames(m, 1, input([], ['jab']), input([], ['jab']))
  frames(m, moves.jab.start - 1)
  assert.equal(m.players[1].hp, rules.life)
  frames(m, 1)
  assert.deepEqual(
    m.players.map((p) => p.hp),
    [952, 952],
  )
})
test('holding away blocks a punch and a throw breaks guard', () => {
  const m = duel(50)
  frames(m, 1, input([], ['jab']), input(['right']))
  frames(m, 5, input(), input(['right']))
  assert.equal(m.players[1].hp, rules.life)
  assert.ok(m.players[1].guard)
  const grapple = duel(49)
  frames(grapple, 1, input(['jab', 'kick'], ['jab', 'kick']), input(['right']))
  frames(grapple, moves.grab.start, input(), input(['right']))
  assert.equal(grapple.grip?.owner, 0)
  assert.equal(grapple.players[1].hp, rules.life)
  frames(grapple, releaseFrame, input(), input(['right']))
  assert.equal(grapple.players[1].hp, 880)
})
test('range, low profile, jump and landing', () => {
  const m = duel(200)
  frames(m, 1, input([], ['punch']), input([], ['up']))
  frames(m, 15)
  assert.ok(m.players[1].height > 0)
  frames(m, 45)
  assert.equal(m.players[1].height, 0)
  assert.equal(m.players[1].hp, rules.life)
  frames(m, 1, input([], ['special']))
  frames(m, 60, input(), input(['down']))
  assert.equal(m.players[1].hp, rules.life)
})
test('projectile hits only once, builds meter and vanishes', () => {
  const m = duel(240)
  frames(m, 1, input([], ['special']))
  frames(m, 90)
  assert.equal(m.players[1].hp, 918)
  assert.ok(m.players[0].energy > 0)
  assert.equal(m.shots.length, 0)
})
test('uppercut and shoulder charge respond to direction', () => {
  for (const [held, key] of [
    ['down', 'upper'],
    ['right', 'ram'],
  ] as const) {
    const m = duel()
    frames(m, 1, input([held], ['special']))
    assert.equal(m.players[0].action?.key, key)
    frames(m, 22)
    assert.ok(m.players[1].hp < rules.life)
  }
})
test('hitstop retains next attack for combo cancel', () => {
  const m = duel()
  frames(m, 1, input([], ['jab']))
  frames(m, 4)
  frames(m, 1, input([], ['punch']))
  frames(m, 16)
  assert.equal(m.players[0].combo, 2)
})
test('ultimate requires and spends full energy, four impacts', () => {
  const m = duel()
  frames(m, 1, input([], ['super']))
  assert.ok(!m.players[0].action)
  m.players[0].energy = 100
  frames(m, 1, input([], ['super']))
  assert.equal(m.players[0].energy, 0)
  frames(m, rules.freezeSuper + 50)
  assert.equal(m.players[0].combo, 4)
  assert.equal(m.players[1].hp, 651)
})
test('passive power is active below 30 percent', () => {
  const m = duel()
  m.players[0].hp = 299
  frames(m, 1, input([], ['jab']))
  frames(m, 8)
  assert.equal(m.players[1].hp, 945)
})
test('double knockout is a draw and resets both fighters', () => {
  const m = duel()
  for (const p of m.players) p.hp = 1
  frames(m, 1, input([], ['jab']), input([], ['jab']))
  frames(m, 4 + rules.outro)
  assert.equal(m.round, 2)
  assert.deepEqual(m.score, [0, 0])
  assert.equal(m.players[1].hp, rules.life)
})
test('time limit, best of three, finished match is immutable', () => {
  const m = duel()
  for (let n = 0; n < 2; n++) {
    m.clock = 1
    m.players[0].hp = 100
    frames(m, 1 + rules.outro + rules.intro)
  }
  assert.equal(m.phase, 'finished')
  assert.deepEqual(m.score, [0, 2])
  const result = () => ({
    winner: m.winner,
    score: [...m.score],
    phase: m.phase,
    round: m.round,
    clock: m.clock,
    life: m.players.map((player) => player.hp),
  })
  const final = result()
  frames(m, rules.hz, input(['right'], ['jab']), input([], ['kick']))
  assert.deepEqual(result(), final)
})
test('CPU closes distance and wins against an idle target deterministically', () => {
  const run = () => {
    const m = new Match('cpu', { ...defaults(), wins: 1 })
    frames(m, 4800)
    assert.equal(m.winner, 1)
    assert.equal(m.phase, 'finished')
    return m.clock
  }
  assert.equal(run(), run())
})
test('Both players can use a super on the first tick of training', () => {
  const m = new Match('training', defaults())
  m.step([input([], ['super']), input([], ['super'])])
  for (const p of m.players) assert.equal(p.action?.key, 'super')
})

test('training never times out', () => {
  const m = new Match('training', defaults())
  frames(m, m.clock + 1)
  assert.equal(m.phase, 'playing')
  for (const player of m.players) assert.equal(player.energy, rules.maxEnergy)
})
