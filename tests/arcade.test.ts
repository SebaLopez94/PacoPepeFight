import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel } from './helpers/duel.ts'
import type { Match } from '../src/combat/combat.ts'
import { arcadeCells, arcadeFrame, cel } from '../src/animation/arcade.ts'
import { sprite, visibleAction } from '../src/animation/animation.ts'
import { roster } from '../src/ui/roster.ts'
import { comboButtons } from '../src/combat/styles.ts'
import { input, poses } from '../src/core/content.ts'
import type { Button, Profile } from '../src/core/content.ts'

const idle = [input(), input()]
function start(first: Profile, gap = 60) {
  return startDuel({ left: 56, gap, fighters: [first, first] })
}
function frame(m: Match, side = 0) {
  const p = m.players[side]
  return arcadeFrame(p, m, visibleAction(p, m)) ?? sprite(p, m)
}
test('Both costumes have a complete arc for every primary attack, including the miss', () => {
  for (const profile of roster) {
    for (const key of [
      'jab',
      'punch',
      'kick',
      'heavy',
      'upper',
      'ram',
      'grab',
      'slipper',
      'super',
    ] as const) {
      for (const side of [0, 1]) {
        const m = start(profile, 520),
          p = m.players[side]
        const keys: Button[] =
          key === 'super'
            ? ['super']
            : comboButtons[key]!.map((k) => (side && k === 'right' ? 'left' : k))
        p.energy = 100
        m.step(side ? [input(), input(keys, keys)] : [input(keys, keys), input()])
        const cells = new Set<string | number>()
        for (let tick = 0; p.action && tick < 230; tick++) {
          const n = frame(m, side)
          if (typeof n === 'number') assert.ok(n >= 0 && n < arcadeCells)
          else assert.ok(poses[n] < profile.rows * 3)
          cells.add(n)
          if (key !== 'slipper')
            assert.equal(
              !!p.hitbox,
              p.action.age >= p.moves[key].start &&
                p.action.age < p.moves[key].start + p.moves[key].active,
            )
          if (m.freeze) {
            m.step(idle)
            assert.equal(frame(m, side), n)
          } else m.step(idle)
        }
        assert.ok(!p.action)
        if (key === 'slipper' && profile.id === 'aj') continue // 12 dedicated bed cels, tested in aj.test.ts
        assert.ok(
          cells.size >= 5 && cells.size <= 8,
          profile.id + ' ' + key + ' ' + [...cells].join(' '),
        )
        if (key === 'punch') assert.ok(cells.has(cel.overshoot))
        if (key === 'heavy') assert.ok(cells.has(cel.drop))
      }
    }
  }
})
test('Connected and blocked strikes skip the miss drawing, and a knockdown draws the gaze', () => {
  for (const key of ['punch', 'heavy'] as const)
    for (const block of [false, true]) {
      const m = start(roster[3])
      const frames = new Set()
      for (let i = 0; i < 80; i++) {
        m.step([i === 0 ? input([], [key]) : input(), block ? input(['right']) : input()])
        frames.add(frame(m))
      }
      assert.ok(!frames.has(key === 'heavy' ? cel.drop : cel.overshoot))
      assert.equal(frames.has(cel.down), !block && key === 'heavy')
      assert.equal(m.players[1].hp === 1000, block)
    }
})
test('Recovery respects high jabs, committed misses and guarded contacts across the roster', () => {
  for (const profile of roster)
    for (const key of ['jab', 'punch', 'kick', 'heavy'] as const)
      for (const outcome of ['miss', 'block', 'hit']) {
        const m = start(profile, outcome === 'miss' ? 350 : 60)
        const p = m.players[0]
        const recovery = new Set<string | number>()
        const defender = new Set<string | number>()
        const move = p.moves[key]
        for (let tick = 0; tick < 72; tick++) {
          m.step([tick ? input() : input([], [key]), outcome === 'block' ? input(['right']) : input()])
          if (p.action && p.action.age >= move.start + move.active) recovery.add(frame(m))
          if (!m.players[1].guard) defender.add(frame(m, 1))
        }
        const label = profile.id + ' ' + key + ' ' + outcome
        assert.equal(recovery.has(cel.coil), false, label)
        assert.equal(recovery.has(cel.overshoot), key === 'punch' && outcome === 'miss', label)
        assert.equal(recovery.has(cel.cover), outcome === 'block', label)
        assert.equal(defender.has(cel.cover), outcome === 'block', label)
        if (key === 'punch' && outcome === 'miss') assert.ok(recovery.has(cel.recover), label)
        if ((key === 'kick' || key === 'heavy') && profile.id !== 'juan')
          assert.ok(recovery.has(cel.plant), label)
      }
})
test('A cross-up tracks the opponent, passes through front view and accepts an immediate jab', () => {
  for (const interrupt of [true, false]) {
    const m = start(roster[5], 70)
    const frames = new Set()
    for (let n = 0; n < 65; n++) {
      m.step([n === 0 ? input(['right'], ['up']) : input(), input()])
      const next = frame(m, 1)
      frames.add(next)
      if (interrupt && next === cel.front) {
        m.step([input(), input([], ['jab'])])
        assert.equal(m.players[1].action?.key, 'jab')
        assert.notEqual(frame(m, 1), cel.front)
        break
      }
    }
    assert.ok(frames.has(cel.up) && frames.has(cel.front))
    assert.equal(m.players[1].face, 1)
  }
})
test('Winner and loser poses are reached after landing, or by timeout, with both sides represented', () => {
  for (const profile of roster)
    for (const side of [0, 1])
      for (const ko of [true, false]) {
        const m = start(profile)
        const target = m.players[1 - side]
        target.hp = 1
        if (!ko) m.clock = 1
        const cmd = ko ? input([], ['heavy']) : input()
        m.step(side ? [input(), cmd] : [cmd, input()])
        const seen = new Set()
        for (let i = 0; i < 125; i++) {
          m.step(idle)
          if (target.height) assert.notEqual(frame(m, 1 - side), cel.lose)
          seen.add(frame(m, side))
        }
        assert.equal(m.winner, side)
        assert.ok(seen.has(cel.down) && seen.has(cel.laugh))
        assert.equal(frame(m, side), cel.win)
        assert.equal(frame(m, 1 - side), cel.lose)
      }
})
