import test from 'node:test'
import assert from 'node:assert/strict'
import { playingMatch } from './helpers/duel.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, rules, churumbel } from '../src/core/content.ts'
import type { Profile } from '../src/core/content.ts'
import { roster } from '../src/ui/roster.ts'
import { comboButtons, inflict } from '../src/combat/styles.ts'
import { transitionTicks, Venue } from '../src/render/stages/venue.ts'
import { Rollback, encode } from '../src/online/rollback.ts'

const idle = input()
function duel(f: Profile, side: number) {
  const match = playingMatch(side ? [churumbel, f] : [f, churumbel])
  const p = match.players[side],
    t = match.players[1 - side]
  p.hp = 900
  p.x = 320
  t.x = 320 + p.face * 55
  t.energy = 40
  t.condition = inflict(p.style, undefined, false)
  if (f.id === 'coca') p.cloud = { x: t.x, life: 100 }
  return { match, p, t }
}

function strike(f: Profile, side: number, block = false, expired = false) {
  const { match, p, t } = duel(f, side)
  const buttons = comboButtons[p.style.follow]!.map((k) => (k === 'right' && p.face < 0 ? 'left' : k))
  if (f.id === 'lazaro') buttons.push('up')
  const guard = block ? input([p.face > 0 ? 'right' : 'left']) : idle
  if (expired) t.condition!.left = 1
  for (let n = 0; n < 75; n++) {
    const attack = n ? idle : input(buttons, buttons)
    match.step(side ? [guard, attack] : [attack, guard])
    if (match.events.some((e) => e.kind === 'hit' || e.kind === 'block')) return { match, p, t }
  }
  throw Error(f.id + ' missed')
}
for (const f of roster) {
  test(f.id + ' spends the matching condition on a clean hit from either side', () => {
    for (const side of [0, 1]) {
      const { p, t } = strike(f, side)
      const normal = strike(f, side, false, true)
      assert.equal(normal.p.payoffTime, 0)
      assert.equal(p.payoffTime, 66)
      assert.equal(t.condition, undefined)
      if (p.style.follow !== 'grab') {
        const guard = strike(f, side, true)
        assert.equal(guard.t.hp, rules.life)
        assert.equal(guard.p.payoffTime, 0)
        assert.equal(guard.t.condition?.kind, p.style.kind)
      }
      switch (f.id) {
        case 'churumbel':
          assert.ok(t.down && !normal.t.down)
          break
        case 'aj':
          assert.equal(p.steps, normal.p.steps + 4000)
          break
        case 'coca':
          assert.equal(p.hp, 936)
          assert.equal(p.cloud, undefined)
          break
        case 'seba':
          assert.equal(t.energy, normal.t.energy - 10)
          assert.equal(p.energy, normal.p.energy + 10)
          break
        case 'pilar':
          assert.equal(p.riposte, 120)
          break
        case 'lazaro':
          assert.equal(t.hp, normal.t.hp - 30)
          break
        case 'juan':
          assert.equal(p.temper, 120)
          break
        case 'emilio':
          assert.ok(t.vy > normal.t.vy && t.stun > normal.t.stun)
          break
        case 'paco':
          assert.ok(t.recoil * p.face < 0)
          break
        case 'fede':
          assert.equal(t.hp, normal.t.hp - 24)
          break
      }
    }
  })
}
test('the CPU can cash in every status through legal directional and airborne commands', () => {
  for (const f of roster) {
    const { match, p } = duel(f, 1)
    match.mode = 'cpu'
    match.settings.difficulty = 2
    match.tick = 1
    for (let n = 0; n < 28 && !p.payoffTime; n++) match.step([idle, idle])
    assert.ok(p.payoffTime, f.id)
  }
})
test('rollback replaces the planned tax collection with a blocked punch', () => {
  const { match } = duel(roster.find((f) => f.id === 'seba')!, 0)
  const net = new Rollback(match, 0)
  for (let i = 0; i < 10; i++) {
    net.advance(i ? 0 : encode(input([], ['punch'])))
    if (i < 9) net.receive(i, 0)
  }
  assert.ok(net.match.players[0].payoffTime)
  net.receive(9, encode(input(['right'])))
  assert.equal(net.match.players[0].payoffTime, 0)
  assert.equal(net.match.players[1].energy, 40)
  assert.equal(net.match.players[1].condition?.kind, 'fine')
  assert.ok(!net.drain().some((e) => e.kind === 'profit'))
})
test('stage lighting follows the round and low health, with no simulation changes', () => {
  const m = new Match('versus', defaults())
  const v = new Venue()
  assert.equal(v.update(m, 1), 0)
  m.players[0].hp = rules.life / 2
  const before = JSON.stringify(m)
  assert.ok(v.update(m, 1) > 0)
  for (let i = 1; i <= transitionTicks; i++) v.update(m, 1)
  assert.equal(v.update(m, 0), 1)
  assert.equal(JSON.stringify(m), before)
  m.players[0].hp = rules.life
  m.round++
  assert.equal(v.update(m, 1), 1)
})

test('a new round continues the lighting change without skipping to the end', () => {
  const m = new Match('versus', defaults())
  const v = new Venue()
  m.players[0].hp = rules.life / 2
  for (let frame = 0; frame < 120; frame++) v.update(m, 1)
  let mix = v.light
  assert.ok(mix > 0 && mix < 0.5)
  m.round++
  m.players[0].hp = rules.life
  assert.equal(v.update(m, 0), mix)
  for (let frame = 0; frame < 200; frame++) {
    const next = v.update(m, 1)
    assert.ok(next >= mix && next - mix <= 0.0051)
    mix = next
  }
  assert.equal(mix, 1)
})
