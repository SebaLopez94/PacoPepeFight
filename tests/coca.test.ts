import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, churumbel, rules } from '../src/content.ts'
import { coca } from '../src/coca.ts'

test('Coca rests after one second and gains 10 energy per second until moving', () => {
  const m = new Match('versus', defaults(), [coca, churumbel])
  m.phase = 'playing'
  const p = m.players[0]
  p.energy = 0
  for (let i = 0; i < rules.hz; i++) m.step([input(), input()])
  assert.equal(p.resting, true)
  assert.equal(p.energy, 0)
  for (let i = 0; i < rules.hz; i++) m.step([input(), input()])
  assert.equal(p.energy, 10)
  m.step([input(['right']), input()])
  assert.equal(p.resting, false)
  assert.equal(p.idleTicks, 0)
})
