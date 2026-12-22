import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel } from './helpers/duel.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, churumbel, rules } from '../src/core/content.ts'
import { roster } from '../src/ui/roster.ts'
import { styles, comboButtons, inflict } from '../src/combat/styles.ts'
import type { Attack, Profile } from '../src/core/content.ts'

function duel(f: Profile, side = 0, gap = 59) {
  const fighters = [churumbel, churumbel]
  fighters[side] = f
  return startDuel({ left: 240, gap, fighters })
}
function buttons(key: Attack, face: number) {
  const list = comboButtons[key]!.map((k) => (k === 'right' && face < 0 ? 'left' : k))
  return input(list, list)
}
const idle = [input(), input()]
test('entrances run together without advancing the clock or accepting attacks, training skips them', () => {
  for (const f of roster) {
    const m = new Match('versus', defaults(), [f, f])
    const clock = m.clock
    const arrivals = []
    for (let i = 0; i < rules.intro; i++) {
      m.step([buttons('punch', 1), buttons('jab', -1)])
      for (const e of m.events) if (e.kind === 'arrival') arrivals.push(e.player)
    }
    assert.deepEqual(arrivals, [0, 1])
    assert.equal(m.clock, clock)
    assert.equal(m.phase, 'playing')
    assert.ok(m.players.every((p) => !p.action && !p.pending && p.hp === rules.life))
    assert.equal(new Match('training', defaults(), [f, f]).phase, 'playing')
  }
})
test('a direct special only applies its short status on contact, and cannot alter the attacker', () => {
  for (const f of roster) {
    const style = styles[f.id]
    for (const block of [false, true]) {
      const m = duel(f, 0, 49)
      const [a, t] = m.players
      for (let i = 0; i < 82; i++) {
        m.step([i === 0 ? buttons(style.trigger, 1) : input(), block ? input(['right']) : input()])
        if (t.condition) break
      }
      if (!block || style.trigger === 'grab') {
        assert.equal(t.condition?.kind, style.kind)
        assert.equal(t.condition?.life, 210)
      } else assert.equal(t.condition, undefined)
      assert.equal(a.condition, undefined)
    }
  }
})
for (const f of roster) {
  test(f.name + ' • unique route works from either side on confirmed hits', () => {
    for (const side of [0, 1]) {
      const m = duel(f, side)
      const p = m.players[side],
        t = m.players[1 - side],
        style = styles[f.id]
      let key: Attack | undefined = style.route[0],
        signatures = 0,
        hits = 0
      for (let i = 0; i < 130; i++) {
        const k = [input(), input()]
        if (key) k[side] = buttons(key, p.face)
        key = undefined
        m.step(k)
        if (m.events.some((e) => e.kind === 'hit')) key = style.route[++hits]
        if (m.events.some((e) => e.kind === 'signature')) signatures++
        if (signatures) break
      }
      assert.equal(hits, style.route.length)
      assert.equal(p.combo, style.route.length)
      assert.equal(signatures, 1)
      assert.equal(t.condition?.kind, style.kind)
      assert.equal(t.condition?.left, 300)
      assert.equal(p.progress, 0)
      for (let i = 0; i < 340; i++) m.step(idle)
      assert.equal(t.condition, undefined)
      assert.equal(p.cloud, undefined)
    }
  })
  test(f.name + ' • blocked jab cannot set up a signature, rounds reset effects', () => {
    const m = duel(f)
    for (let i = 0; i < 15; i++) m.step([i === 0 ? buttons('jab', 1) : input(), input(['right'])])
    assert.equal(m.players[0].progress, 0)
    assert.equal(m.players[1].condition, undefined)
    m.players[1].condition = inflict(styles[f.id], undefined, false)
    m.clock = 1
    for (let i = 0; i <= rules.outro + 5; i++) m.step(idle)
    assert.equal(m.round, 2)
    assert.equal(m.players[1].condition, undefined)
  })
}
test('tax accumulates fractional income even on 1-point payments and never touches existing energy', () => {
  const p = duel(churumbel).players[0]
  p.energy = 20
  p.condition = inflict(styles.seba, undefined, false)
  for (let i = 0; i < 20; i++) p.gain(1)
  assert.equal(p.energy, 34)
})
test('Pilar locks only strong punches and the lock expires', () => {
  const m = duel(churumbel)
  const p = m.players[0]
  p.condition = inflict(styles.pilar, undefined, false)
  m.step([buttons('punch', 1), input()])
  const currentAction = () => p.action
  assert.equal(currentAction(), undefined)
  m.step([buttons('jab', 1), input()])
  assert.equal(currentAction()?.key, 'jab')
  for (let i = 0; i < 250; i++) m.step(idle)
  m.step([buttons('punch', 1), input()])
  assert.equal(currentAction()?.key, 'punch')
})
test('AI spam disables dashes, cold stacks to three and sneezes, the cloud only slows its opponent', () => {
  const m = duel(churumbel, 0, 350),
    [p, t] = m.players
  p.condition = inflict(styles.lazaro, undefined, false)
  for (let i = 0; i < 2; i++) m.step([input(['right'], ['right']), input()])
  assert.equal(p.dash, 0)
  for (let i = 0; i < 4; i++) p.condition = inflict(styles.aj, p.condition, false)
  assert.equal(p.condition.level, 3)
  for (let i = 0; i < 49; i++) m.step(idle)
  assert.ok(p.sniff)
  p.condition = undefined
  p.sniff = 0
  p.cloud = { x: t.x, life: 110 }
  m.step([input(['right']), input(['left'])])
  assert.ok(Math.abs(t.vx) < Math.abs(p.vx))
})
test('an interrupted sequence clears when hit stun runs out', () => {
  const m = duel(churumbel)
  m.step([buttons('jab', 1), input()])
  for (let j = 0; j < 35; j++) m.step(idle)
  assert.equal(m.players[0].progress, 0)
})
