import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import { Footwork } from '../src/footwork.ts'
import { roster } from '../src/roster.ts'

const flat = new Footwork().sample(1)
test('Forward and retreat start on opposite feet, with a stationary support through interpolation', () => {
  for (const dir of [-1, 1]) {
    const gait = new Footwork()
    const plant = dir > 0 ? 'rear' : 'front'
    let x = 0
    for (let i = 0; i < 5; i++) {
      gait.update(2 * dir)
      for (const t of [0, 0.5, 1]) {
        const foot = gait.sample(t)[plant]
        assert.equal(x + 2 * dir * t + foot.x, 0)
        assert.equal(foot.lift, 0)
      }
      x += 2 * dir
    }
    assert.equal(gait.sample(1).front.x, 10)
    assert.equal(gait.sample(1).rear.x, -10)
    for (let i = 0; i < 10; i++) {
      gait.update(2 * dir)
      x += 2 * dir
      const support = gait.sample(1)[dir > 0 ? 'front' : 'rear']
      assert.equal(x + support.x, 20 * dir)
      assert.equal(support.lift, 0)
    }
  }
})

test('Interruptions, reversals and braking settle onto both feet without stale motion', () => {
  for (const [half, spread] of [
    [10, 0],
    [9, 3],
    [8, 7],
  ]) {
    for (let i = 1; i < 32; i++) {
      const gait = new Footwork()
      for (let j = 0; j < i; j++) gait.update(rules.walk, half, spread)
      for (let j = 0; j < i % 7; j++) gait.update(0, half, spread)
      for (let j = 0; j < i; j++) {
        gait.update(-rules.retreat, half, spread)
        const { front, rear } = gait.sample(1)
        assert.ok(!front.lift || !rear.lift)
        assert.ok(Math.max(Math.abs(front.x), Math.abs(rear.x)) < half + spread + 2)
      }
      for (let j = 0; j < 16; j++) gait.update(0, half, spread)
      assert.deepEqual(gait.sample(1), flat)
    }
  }
})

test('All fighters use facing-relative footwork, hold through hitstop and stop against the wall', () => {
  for (const fighter of roster) {
    const match = new Match('versus', defaults(), [fighter, fighter])
    match.phase = 'playing'
    const retreat = [input(['left']), input(['right'])]
    match.step(retreat)
    const [a, b] = match.players.map((p) => p.footwork.sample(1))
    assert.ok(a.rear.lift > 0 && b.rear.lift > 0)
    assert.ok(Math.abs(a.front.x - b.front.x) < 1e-8)
    match.freeze = 2
    match.step(retreat)
    assert.deepEqual(match.players[0].footwork.sample(1), a)
    for (let j = 0; j < 130; j++) match.step(retreat)
    for (const p of match.players) assert.deepEqual(p.footwork.sample(1), flat)
    match.step([input(['right']), input(['left'])])
    match.step([input([], ['jab']), input([], ['jab'])])
    for (const p of match.players) assert.deepEqual(p.footwork.sample(0), flat)
  }
})
