import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { input, defaults, rules, moves } from '../src/content.ts'

function duel(distance = 60) {
  const m = new Match('versus', defaults())
  m.phase = 'playing'
  m.players[0].x = 100
  m.players[1].x = 100 + distance
  return m
}
function frames(m: Match, n: number, a = input(), b = input()) {
  for (let j = 0; j < n; j++) m.step([a, b])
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
  frames(grapple, 6, input(), input(['right']))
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
test('training never times out', () => {
  const m = new Match('training', defaults())
  frames(m, 7000)
  assert.equal(m.phase, 'playing')
  assert.equal(m.players[1].energy, rules.maxEnergy)
})
