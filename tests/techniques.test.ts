import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules as R } from '../src/content.ts'
import type { Button, Input } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { encode, Rollback } from '../src/rollback.ts'
import { chargeReady, maxCharge } from '../src/techniques.ts'
const none = input()
const tap = (...keys: Button[]) => input(keys, keys)
const upper = input(['down'], ['special'])
function duel() {
  const m = new Match('versus', defaults())
  m.phase = 'playing'
  m.players[0].x = 240
  m.players[1].x = 300
  return m
}
function frames(m: Match, n: number, cmd = none, defense = none) {
  for (let i = 0; i < n; i++) m.step([cmd, defense])
}
for (const wall of [false, true])
  test(
    wall
      ? 'A wall bounce affords exactly one extra strike'
      : 'Launcher connects twice in midair then locks out further hits',
    () => {
      for (const profile of roster)
        for (const side of [0, 1]) {
          const m = new Match('versus', defaults(), [profile, profile])
          m.phase = 'playing'
          const p = m.players[side],
            t = m.players[1 - side]
          t.x = wall ? (side ? 56 : 584) : 320
          p.x = t.x - p.face * 62
          let last = 0,
            hits = 0,
            bounces = 0,
            lands = 0
          for (let i = 0; i < 140; i++) {
            let cmd = none
            if (!i) cmd = wall ? tap('heavy') : upper
            if (p.combo > last && (!wall || t.bounced)) {
              last = p.combo
              cmd = tap(last === 1 ? 'jab' : 'punch')
            }
            m.step(side ? [none, cmd] : [cmd, none])
            for (const e of m.events) {
              if (e.kind === 'wall') bounces++
              if (e.kind === 'land' && e.player === t.id) lands++
              if (e.kind === 'hit') {
                if (hits && !wall) assert.ok(p.height && t.height)
                hits++
              }
            }
          }
          assert.equal(hits, wall ? 2 : 3, profile.id)
          assert.equal(bounces, Number(wall))
          assert.equal(lands, 1)
          assert.equal(t.juggle, 0)
          assert.equal(p.combo, 0)
        }
    },
  )
test('Special cancel checks meter, costs exactly 25 and does not retract a released projectile', () => {
  for (const meter of [24, 25, 100])
    for (const released of [false, true]) {
      const m = duel(),
        p = m.players[0]
      m.players[1].x = 550
      p.energy = meter
      m.step([tap('special'), none])
      if (released) frames(m, p.moves.slipper.start)
      m.step([tap('taunt'), none])
      assert.equal(p.energy, meter < 25 ? meter : meter - 25)
      assert.equal(!p.action, meter >= 25)
      assert.equal(m.shots.length, Number(released))
      assert.equal(
        m.events.some((e) => e.kind === 'cancel'),
        meter >= 25,
      )
    }
})
test('Holding a strong attack gives a bounded charge, taps keep original startup', () => {
  for (const key of ['punch', 'heavy'] as const)
    for (const extra of [0, chargeReady - 1, chargeReady, maxCharge + 9]) {
      const m = duel(),
        move = m.players[0].moves[key]
      let hit = -1,
        charged = 0
      for (let i = 0; i < 60; i++) {
        m.step([!i ? tap(key) : i < move.start + extra ? input([key]) : none, none])
        if (m.events.some((e) => e.kind === 'charged')) charged++
        if (m.events.some((e) => e.kind === 'hit')) {
          hit = i
          break
        }
      }
      assert.equal(hit, move.start + Math.min(extra, maxCharge))
      assert.equal(charged, Number(extra >= chargeReady))
      assert.equal(m.players[1].hp, R.life - Math.round(move.power * (charged ? 1.35 : 1)))
    }
})
test('Perfect counter uses three startup ticks, 12 half-speed frames and preserves follow-up input', () => {
  const m = duel()
  m.step([tap('jab'), tap('kick')])
  frames(m, 4)
  assert.ok(m.events.some((e) => e.kind === 'perfect'))
  const start = m.tick
  frames(m, m.freeze)
  m.step([tap('punch'), none])
  frames(m, 11)
  assert.equal(m.tick, start + 6)
  assert.equal(m.slow, 0)
  assert.equal(m.players[0].action?.key, 'punch')
  const early = duel()
  early.step([tap('jab'), tap('heavy')])
  frames(early, 4)
  assert.equal(early.slow, 0)
})
test('Directional recovery only samples descent and neutral stays at the landing spot', () => {
  const positions = []
  for (const dir of [-1, 0, 1]) {
    const m = duel(),
      p = m.players[1]
    m.step([upper, none])
    let x = 0
    for (let i = 0; i < 75; i++) {
      m.step([none, p.vy < 0 && dir ? input([dir < 0 ? 'left' : 'right']) : none])
      if (m.events.some((e) => e.player === 1 && e.kind === 'land')) x = p.x
    }
    assert.ok(x)
    positions.push(p.x - x)
    assert.equal(p.recoverDir, 0)
  }
  assert.ok(positions[0] < -20)
  assert.equal(positions[1], 0)
  assert.ok(positions[2] > 20)
})
test('Breaker clears a real juggle only on hit two with 50 energy, including delayed rollback', () => {
  for (const energy of [49, 50]) {
    const m = duel(),
      online = new Rollback(duel(), 0)
    const remote: number[] = [],
      expected = [],
      confirmed = []
    let tried = false,
      first = false
    for (let i = 0; i < 90; i++) {
      const [p, t] = m.players
      let a: Input = i ? none : upper,
        b = none
      if (!first && p.combo === 1) {
        first = true
        a = tap('jab')
        b = tap('heavy', 'punch')
      }
      if (!tried && p.combo === 2) {
        tried = true
        b = tap('heavy', 'punch')
        assert.equal(t.energy, energy)
      }
      if (!i) {
        const gain =
          Math.ceil(p.moves.upper.power / 7) +
          Math.ceil(Math.round(p.moves.jab.power * R.comboScale * R.juggleScale) / 7)
        t.energy = online.match.players[1].energy = energy - gain
      }
      m.step([a, b])
      expected.push(...m.events)
      remote.push(encode(b))
      assert.ok(online.advance(encode(a)))
      if (i >= 6) assert.ok(online.receive(i - 6, remote[i - 6]))
      confirmed.push(...online.drain())
    }
    assert.ok(tried)
    while (online.received < remote.length) online.receive(online.received, remote[online.received])
    confirmed.push(...online.drain())
    assert.deepEqual(confirmed, expected)
    assert.equal(expected.filter((e) => e.kind === 'break').length, Number(energy === 50))
    assert.equal(m.players[1].energy, energy === 50 ? 0 : 49)
    assert.equal(online.match.players[1].x, m.players[1].x)
  }
})
test('Closing camera eases in near timeout and gives both fighters room at long range', async () => {
  const { ImpactFX } = await import('../src/impact.ts')
  const m = duel()
  const fx = new ImpactFX()
  const follow = (cinematic = true) => fx.tick(m, () => 'idle', false, cinematic)
  m.clock = R.hz * 11
  follow()
  assert.equal(fx.camera.zoom, 0)
  m.clock = 2 * R.hz
  follow(false)
  assert.equal(fx.camera.zoom, 0)
  for (let i = 0; i < 30; i++) follow()
  assert.ok(fx.camera.zoom > 0.1)
  const before = fx.camera.zoom
  m.players[0].x = R.edge
  m.players[1].x = R.width - R.edge
  follow()
  assert.ok(fx.camera.zoom > 0 && fx.camera.zoom < before)
  for (let i = 0; i < 30; i++) follow()
  assert.equal(fx.camera.zoom, 0)
})
test('Blocked launcher, crouching sweep and mid-stage kick cannot start a second sequence', () => {
  for (const special of [upper, tap('heavy'), input(['down'], ['heavy'])]) {
    const m = duel()
    const t = m.players[1]
    m.step([special, special === upper ? input(['right']) : none])
    for (let i = 0; i < 75; i++) {
      m.step([none, special === upper ? input(['right']) : none])
      assert.equal(t.juggle, 0)
      assert.ok(!t.bounced)
    }
  }
})
