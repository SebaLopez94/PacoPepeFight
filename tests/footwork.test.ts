import test from 'node:test'
import assert from 'node:assert/strict'
import { playingMatch } from './helpers/duel.ts'
import { input, rules } from '../src/core/content.ts'
import { Footwork } from '../src/animation/footwork.ts'
import { gaits } from '../src/animation/gaits.ts'
import { sprite } from '../src/animation/animation.ts'
import { roster } from '../src/ui/roster.ts'

const flat = new Footwork().sample(1)

test('Walking keeps a narrower stance than the old symmetric side step in both directions', () => {
  for (const gait of Object.values(gaits)) {
    for (const dx of [rules.walk, -rules.retreat]) {
      const feet = new Footwork()
      const half = gait.half * (dx > 0 ? 1 : gait.retreat)
      let widest = 0
      for (let i = 0; i < 50; i++) {
        feet.travel(dx, gait, false)
        const { front, rear } = feet.sample(1)
        widest = Math.max(widest, front.x - rear.x)
      }
      assert.ok(widest < 2 * (gait.spread + 0.9 * half))
    }
  }
})

test('Each gait has a distinct forward and retreat cycle with continuous support', () => {
  for (const dir of [-1, 1]) {
    const cycles = new Set<string>()
    for (const gait of Object.values(gaits)) {
      const feet = new Footwork()
      const cycle = []
      for (let i = 0; i < 38; i++) {
        const dash = i >= 13 && i < 22
        const dx = dir * (dash ? rules.dashSpeed : dir > 0 ? rules.walk : rules.retreat)
        const before = feet.sample(1)
        feet.travel(dx, gait, dash)
        assert.deepEqual(feet.sample(0), before)
        for (const t of [0.2, 0.5, 0.75, 1]) {
          const { front, rear } = feet.sample(t)
          assert.ok(!front.lift || !rear.lift)
          for (const foot of [front, rear]) {
            assert.ok(Number.isFinite(foot.x) && foot.lift >= 0)
            assert.ok(Math.abs(foot.x) < 20 && foot.lift < 16)
          }
          cycle.push([front.x, rear.lift])
        }
      }
      cycles.add(JSON.stringify(cycle))
    }
    assert.equal(cycles.size, roster.length + 1) // Juan has a second, angry gait.
  }
})

test('Double tap keeps the moving stance, brakes in place and never delays a strike', () => {
  for (const f of roster) {
    for (const dir of ['left', 'right'] as const) {
      const m = playingMatch([f, f])
      const p = m.players[0]
      const tap = input([dir], [dir])
      m.step([tap, input()])
      m.step([input(), input()])
      const start = p.x
      for (let i = 0; i < rules.dashTicks; i++) {
        m.step([i ? input([dir]) : tap, input()])
        assert.equal(sprite(p, m), 'idle')
        assert.ok(p.footwork.sample(1).run > 0)
      }
      assert.ok(Math.abs(Math.abs(p.x - start) - rules.dashSpeed * rules.dashTicks) < 1e-8)
      const end = p.x
      m.step([input(), input()])
      assert.ok(p.footwork.sample(1).brake > 0)
      assert.equal(p.x, end)
      m.step([input([], ['jab']), input()])
      assert.equal(p.action?.key, 'jab')
      assert.equal(p.action?.age, 0)
    }
  }
})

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
    const match = playingMatch([fighter, fighter])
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
