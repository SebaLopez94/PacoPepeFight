import test from 'node:test'
import assert from 'node:assert/strict'
import { playingMatch, frames } from './helpers/duel.ts'
import { input, churumbel, rules } from '../src/core/content.ts'
import { coca } from '../src/fighters/coca.ts'

test('Coca rests after one second and gains 10 energy per second until moving', () => {
  const m = playingMatch([coca, churumbel])
  const p = m.players[0]
  p.energy = 0
  frames(m, rules.hz)
  assert.equal(p.resting, true)
  assert.equal(p.energy, 0)
  frames(m, rules.hz)
  assert.equal(p.energy, 10)
  m.step([input(['right']), input()])
  assert.equal(p.resting, false)
  assert.equal(p.idleTicks, 0)
})
