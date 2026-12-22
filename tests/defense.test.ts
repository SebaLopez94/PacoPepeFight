import test from 'node:test'
import assert from 'node:assert/strict'
import { input, rules as R } from '../src/core/content.ts'
import { frames, startDuel, deliverRemaining } from './helpers/duel.ts'
import { gripFrames, clashTarget, clashEnd } from '../src/combat/defense.ts'
import { releaseFrame } from '../src/combat/exchanges.ts'
import { arcadeFrame, cel } from '../src/animation/arcade.ts'
import { roster } from '../src/ui/roster.ts'
import { Rollback, encode } from '../src/online/rollback.ts'

const close = () => startDuel({ left: R.width - R.edge - 49, gap: 49 })
const grab = input([], ['jab', 'kick'])
const ultimate = input([], ['super'])
const back = input(['right'])
const low = input(['down', 'right'])

test('High, low and neutral strikes demand the correct guard at contact', () => {
  for (const strike of ['jab', 'heavy', 'sweep'])
    for (const defense of [back, low]) {
      const m = close()
      const key = strike === 'jab' ? 'jab' : 'heavy'
      m.step([input(strike === 'sweep' ? ['down'] : [], [key]), defense])
      frames(m, m.players[0].moves[key].start, input(), defense)
      const blocks = strike === 'jab' || (strike === 'sweep') === (defense === low)
      assert.equal(
        m.events.some((e) => e.kind === (blocks ? 'block' : 'hit')),
        true,
        strike + ' ' + (defense === low),
      )
    }
})

test('Repeated blocks crack guard, never KO, and dropping guard recovers it', () => {
  const m = close()
  const t = m.players[1]
  function jab() {
    m.players[0].x = t.x - 49
    m.step([input([], ['jab']), back])
    frames(m, m.players[0].moves.jab.start, input(), back)
  }
  jab()
  assert.ok(t.guardWear > 0)
  frames(m, 240)
  assert.equal(t.guardWear, 0)
  t.hp = 1
  for (let n = 0; n < 6 && !t.guardBroken; n++) {
    jab()
    if (!t.guardBroken) frames(m, 21, input(), back)
  }
  assert.equal(t.hp, 1)
  assert.ok(t.guardBroken && t.stun && !t.guard)
  frames(m, 60)
  assert.equal(t.guardBroken, false)
})

test('Double back evades a fresh jab but loses to the same low strike', () => {
  for (const sweep of [false, true]) {
    const m = close(),
      start = m.players[0].moves.jab.start
    const tap = input(['right'], ['right'])
    m.step([input(sweep ? ['down'] : [], ['jab']), tap])
    frames(m, start - 1)
    m.step([input(), tap])
    assert.ok(m.players[1].evadeCooldown)
    assert.equal(m.players[1].hp < R.life, sweep)
  }
})

test('Both strong buttons can feint before contact, with recovery and cooldown', () => {
  for (const key of ['punch', 'heavy'] as const) {
    const m = close(),
      p = m.players[0]
    m.step([input([], [key]), input()])
    frames(m, 2)
    m.step([input([], ['taunt']), input()])
    assert.ok(p.feint && p.feintCooldown && !p.action)
    assert.ok(m.events.some((e) => e.kind === 'feint'))
    frames(m, 10)
    assert.equal(m.players[1].hp, R.life)
    m.step([input([], [key]), input()])
    m.step([input([], ['taunt']), input()])
    assert.equal(m.players[0].action?.key, key)
  }
})

test('Two fast opposing shots crossing in one tick annihilate only at matching height', () => {
  for (const offset of [0, 30]) {
    const m = close()
    m.shots = [
      { owner: 0, x: 200, dx: 50, y: 240, life: 5 },
      { owner: 1, x: 250, dx: -50, y: 240 + offset, life: 5 },
    ]
    frames(m, 1)
    assert.equal(m.shots.length, offset ? 2 : 0)
    assert.equal(m.events.filter((e) => e.kind === 'collide').length, offset ? 0 : 1)
  }
})

test('A step into a grab catches walking back but a deliberate evade or jump gets clear', () => {
  for (const move of ['retreat', 'evade', 'jump']) {
    const m = startDuel({ left: 200, gap: 56 })
    const tap = input(['right'], ['right'])
    m.step([grab, move === 'evade' ? tap : back])
    frames(m, 1)
    m.step([input(), move === 'evade' ? tap : move === 'jump' ? input([], ['up']) : back])
    frames(m, 7, input(), back)
    assert.equal(!!m.grip, move === 'retreat')
  }
})

test('A shot interrupting the initial grip never awards instant throw damage', () => {
  const m = close()
  m.step([grab, input()])
  frames(m, m.players[0].moves.grab.start - 1)
  m.shots.push({ owner: 1, x: m.players[0].x + 5, y: R.ground - 85, dx: -5, life: 3 })
  frames(m, 1)
  assert.equal(m.grip, undefined)
  assert.ok(m.players[0].stun)
  assert.equal(m.players[1].hp, R.life)
})

test('Ten fighters lock, pull and lift on either wall, damage only on release', () => {
  for (const [i, f] of roster.entries())
    for (const side of [0, 1]) {
      const m = startDuel({
        left: side ? R.edge : R.width - R.edge - 49,
        gap: 49,
        fighters: [f, roster[(i + 1) % roster.length]],
      })
      const p = m.players[side],
        t = m.players[1 - side]
      m.step(side ? [input(), grab] : [grab, input()])
      frames(m, p.moves.grab.start)
      assert.equal(m.grip?.owner, side)
      const clock = m.clock
      for (let n = 0; n < releaseFrame; n++) {
        assert.equal(arcadeFrame(t, m, t.action), cel.caught)
        assert.equal(t.hp, R.life)
        assert.ok(m.players[0].x >= R.edge && m.players[1].x <= R.width - R.edge)
        if (n === 18) assert.ok(t.height > 35 && arcadeFrame(p, m, p.action) === cel.hoist)
        frames(m, 1)
      }
      assert.equal(m.clock, clock)
      assert.ok(!m.grip && t.hp < R.life && t.down && t.height > 0)
      assert.equal(t.reaction?.attack, 'grab')
    }
})

test('Simultaneous holds and the last tech tick escape cleanly, late or stunned inputs do not', () => {
  for (const age of [-1, 0, gripFrames - 1, gripFrames]) {
    const m = close()
    m.step([grab, age < 0 ? grab : input()])
    frames(m, m.players[0].moves.grab.start)
    if (age >= 0) {
      frames(m, age)
      m.step([input(), grab])
    }
    assert.equal(
      m.events.some((e) => e.kind === 'tech'),
      age < gripFrames,
    )
    frames(m, releaseFrame)
    assert.equal(m.players[1].hp === R.life, age < gripFrames)
  }
  const m = close()
  m.players[1].stun = 18
  m.step([grab, input()])
  frames(m, m.players[0].moves.grab.start)
  assert.equal(m.grip?.escapable, false)
  frames(m, releaseFrame, input(), grab)
  assert.ok(m.players[1].down)
})

function charge() {
  const m = close()
  for (const p of m.players) p.energy = R.maxEnergy
  return m
}
test('Super clash scores only the first fresh press and repels on a tie', () => {
  for (const [left, right, winner] of [
    [-1, -1, -1],
    [40, 44, -1],
    [0, 45, 1],
    [42, 39, 0],
  ]) {
    const m = charge()
    m.step([ultimate, ultimate])
    for (let i = 0; i < 99 && !m.clash; i++) frames(m, 1)
    assert.ok(m.clash)
    const clock = m.clock
    for (let i = 0; i < clashEnd; i++) {
      m.step([
        i === left || (left === 0 && i === clashTarget) ? ultimate : input(['super']),
        i === right ? ultimate : input(['super']),
      ])
    }
    assert.equal(m.clock, clock)
    assert.equal(m.clash, undefined)
    for (const p of m.players) assert.equal(p.hp < R.life, winner === 1 - p.id)
    frames(m, 60)
    if (winner < 0) assert.ok(m.players.every((p) => p.hp === R.life))
  }
})

test('Rollback replays a late escape and a late super tap, confirming each event exactly once', () => {
  for (const duel of [false, true]) {
    const m = charge(),
      net = new Rollback(charge(), 0),
      packets: number[] = []
    const events: string[] = []
    for (let i = 0; i < 175; i++) {
      const left = i ? input() : duel ? ultimate : grab
      const right = duel
        ? !i || m.clash?.age === clashTarget
          ? ultimate
          : input()
        : m.grip?.age === gripFrames - 1
          ? grab
          : input()
      m.step([left, right])
      events.push(...m.events.map((e) => e.kind))
      packets.push(encode(right))
      assert.ok(net.advance(encode(left)))
      if (i >= 5) assert.ok(net.receive(i - 5, packets[i - 5]))
    }
    deliverRemaining(net, packets)
    assert.deepEqual(net.match.players, m.players)
    assert.deepEqual(
      net.drain().map((e) => e.kind),
      events,
    )
    assert.equal(events.filter((e) => e === (duel ? 'clashResult' : 'tech')).length, 1)
  }
})
