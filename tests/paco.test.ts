import test from 'node:test'
import assert from 'node:assert/strict'
import { playingMatch } from './helpers/duel.ts'
import { Match } from '../src/combat/combat.ts'
import { input, defaults, churumbel, rules } from '../src/core/content.ts'
import type { Button } from '../src/core/content.ts'
import { paco, patentBonus } from '../src/fighters/paco.ts'
import { inflict, styles } from '../src/combat/styles.ts'
import { sprite } from '../src/animation/animation.ts'

test('Patente counts different devices only on clean contact and starts again after the third', () => {
  const m = playingMatch([paco, churumbel])
  const [p, rival] = m.players
  function strike(button: Button, blocked = false) {
    p.x = 200
    rival.x = 260
    for (let i = 0; i < 60; i++)
      m.step([i ? input() : input([], [button]), blocked ? input(['right']) : input()])
  }
  strike('kick', true)
  assert.equal(p.inventions.size, 0)
  strike('jab')
  strike('punch')
  assert.deepEqual([...p.inventions], ['ventosa'])
  strike('kick')
  assert.equal(p.inventions.size, 2)
  const energy = p.energy
  strike('special')
  assert.equal(p.inventions.size, 0)
  assert.equal(p.energy, energy + Math.ceil(paco.moves.slipper.power / 5) + patentBonus)
  assert.equal(rival.condition?.kind, 'butter')
  strike('jab')
  assert.equal(p.inventions.size, 1)
})

test('Butter slows retreat on either side but leaves forward motion unchanged', () => {
  const m = new Match('training', defaults(), [paco, paco])
  for (const p of m.players) p.condition = inflict(styles.paco, undefined, false)
  m.step([input(['left']), input(['right'])])
  for (const p of m.players) assert.ok(Math.abs(Math.abs(p.vx) - rules.retreat * 0.7) < 1e-6)
  m.step([input(['right']), input(['left'])])
  for (const p of m.players) assert.equal(Math.abs(p.vx), rules.walk)
})

test('The toaster loads, fires from the correct side and can be ducked', () => {
  const m = new Match('training', defaults(), [churumbel, paco])
  const [target, p] = m.players
  const down = input(['down'])
  m.step([down, input([], ['special'])])
  assert.equal(sprite(p, m), 'loadToast')
  for (let i = 0; i < paco.moves.slipper.start; i++) m.step([down, input()])
  assert.equal(sprite(p, m), 'toaster')
  assert.ok(m.shots[0].dx < 0 && m.shots[0].x < p.x)
  for (let i = 0; i < 100; i++) m.step([down, input()])
  assert.equal(target.hp, rules.life)
  assert.equal(target.condition, undefined)
  assert.equal(p.inventions.size, 0)
  assert.equal(m.shots.length, 0)
})
