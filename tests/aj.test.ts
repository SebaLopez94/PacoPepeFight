import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, moves, churumbel, palette, rules } from '../src/content.ts'
import { aj, pedometer, sneezeCel } from '../src/aj.ts'
import { Selection } from '../src/roster.ts'

function duel(distance = 120) {
  const m = new Match('versus', defaults(), [aj, churumbel])
  m.phase = 'playing'
  m.players[0].x = 110
  m.players[1].x = 110 + distance
  return m
}
function frames(m: Match, n: number, a = input()) {
  for (let j = 0; j < n; j++) m.step([a, input()])
}
test('AJ uses his own palette and independent moves on either side', () => {
  assert.equal(palette([churumbel, aj], 1), 'aj')
  assert.equal(palette([aj, aj], 1), 'ajPurple')
  const d = new Selection()
  d.reset('versus')
  assert.deepEqual(d.picks, [churumbel, aj])
  d.reset('training')
  d.cycleOpponent()
  assert.equal(d.picks[1], aj)
  d.reset('cpu')
  d.cycleOpponent()
  assert.equal(d.picks[1], aj)
  assert.equal(churumbel.moves.slipper.name, '¡BOOOOOM!')
  assert.notEqual(moves.upper.power, aj.moves.upper.power)
})
test('AJ does not get Churumbel’s rage, earns step bonus once and resets it next round', () => {
  const m = duel(240),
    p = m.players[0]
  p.hp = 100
  assert.equal(p.rage, false)
  p.x = rules.edge
  frames(m, 60, input(['left']))
  assert.equal(p.steps, 0)
  for (let i = 0; i < 5; i++) {
    frames(m, 110, input(['right']))
    frames(m, 150, input(['left']))
  }
  assert.equal(p.steps, pedometer.goal)
  assert.equal(p.energy, 25)
  frames(m, 1, input(['right']))
  assert.equal(p.vx, rules.walk * 1.25)
  m.clock = 1
  frames(m, 1 + rules.outro)
  assert.equal(m.players[0].profile, aj)
  assert.equal(m.players[0].steps, 0)
})
test('guitar hits five times from mid range with a finisher and no auto advance', () => {
  const m = duel(140),
    [a, b] = m.players
  a.energy = 100
  frames(m, 1, input([], ['super']))
  let beats = 0
  for (let i = 0; i < rules.freezeSuper + 85; i++) {
    frames(m, 1)
    if (m.events.some((e) => e.kind === 'guitar')) beats++
  }
  assert.equal(beats, 5)
  assert.equal(a.x, 110)
  assert.equal(a.energy, 0)
  assert.equal(b.hp, 654)
  assert.equal(a.combo, 5)
})
test('AJ sits down, throws the tissue on the sneeze and stands up in reverse order', () => {
  const m = duel(420)
  const stages: number[] = []
  for (let tick = 0; tick < 60; tick++) {
    frames(m, 1, tick === 0 ? input([], ['special']) : input())
    const action = m.players[0].action
    if (!action) break
    const cel = sneezeCel(action.age - aj.moves.slipper.start)
    if (stages.at(-1) !== cel) stages.push(cel)
    if (m.events.some((e) => e.kind === 'sneeze')) {
      assert.equal(cel, 9)
      assert.equal(tick, 22)
      assert.equal(m.shots.length, 1)
    }
  }
  assert.deepEqual(stages, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 5, 4, 3, 2, 1, 0])
  assert.equal(m.players[0].action, undefined)
})
test('sneeze can be dodged or blocked and has a distinct projectile', () => {
  for (const defense of [input(), input(['down']), input(['right'])]) {
    const m = duel(240)
    m.step([input([], ['special']), defense])
    for (let i = 0; i < aj.moves.slipper.start; i++) m.step([input(), defense])
    assert.ok(m.events.some((e) => e.kind === 'sneeze'))
    for (let i = 0; i < 100; i++) m.step([input(), defense])
    assert.equal(m.players[1].hp, defense.held.size ? 1000 : 925)
  }
})
test('taunts rotate separately and the stride adds steps', () => {
  const m = duel(330)
  frames(m, 1, input([], ['taunt']))
  const p = m.players[0],
    first = p.speech
  frames(m, 80)
  frames(m, 1, input([], ['taunt']))
  assert.notEqual(p.speech, first)
  frames(m, 80)
  frames(m, 1, input(['right'], ['special']))
  frames(m, 30)
  assert.ok(p.steps > 2500)
})
