import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { jumpFrame } from '../src/jump.ts'
import { sprite } from '../src/animation.ts'
import { encode, Rollback } from '../src/rollback.ts'

const idle = [input(), input()]
const jump = input([], ['up'])
function duel(f = roster[3]) {
  const m = new Match('versus', defaults(), [f, f])
  m.phase = 'playing'
  return m
}

test('All fighters show five phases on the original arc and touch down once', () => {
  for (const f of roster) {
    const m = duel(f)
    const phases: string[] = []
    const sounds: string[] = []
    const p = m.players[0]
    for (let t = 1; t <= 55; t++) {
      m.step(t === 1 ? [jump, input()] : idle)
      const height = Math.max(0, t * rules.jump - (rules.gravity * t * (t - 1)) / 2)
      assert.ok(Math.abs(height - p.height) < 1e-8, f.id)
      for (const part of [0.25, 0.5, 1]) {
        const frame = jumpFrame(p, m.tick, part)
        if (frame && frame.phase !== phases.at(-1)) phases.push(frame.phase)
        if (frame?.phase === 'land') assert.equal(p.height, 0)
      }
      for (const e of m.events) {
        if (e.kind !== 'takeoff' && e.kind !== 'land') continue
        assert.equal(e.y, rules.ground)
        assert.ok(e.force! > 0.9)
        sounds.push(e.kind)
      }
    }
    assert.deepEqual(phases, ['flex', 'push', 'rise', 'fall', 'land'], f.id)
    assert.deepEqual(sounds, ['takeoff', 'land'])
    assert.equal(p.flight, undefined)
  }
})

test('The short jump turns at its own apex and generates a lighter landing', () => {
  const m = duel()
  m.players[1].condition = { kind: 'rubble', left: 80, life: 80, level: 1 }
  m.step([jump, jump])
  const landings = []
  for (let t = 2; t <= 45; t++) {
    m.step(idle)
    if (t === 19)
      assert.deepEqual(
        m.players.map((p) => jumpFrame(p, m.tick, 1)?.phase),
        ['rise', 'fall'],
      )
    landings.push(...m.events.filter((e) => e.kind === 'land'))
  }
  assert.deepEqual(
    landings.map((e) => e.player),
    [1, 0],
  )
  assert.ok(landings[0].force! < landings[1].force!)
})

test('Aerial attacks retain their contact pose and landing does not lock the next input', () => {
  const m = duel()
  const p = m.players[0]
  m.step([input([], ['up', 'kick']), input()])
  for (let i = 0; i < p.moves.kick.start; i++) m.step(idle)
  assert.equal(sprite(p, m), 'flying')
  assert.ok(p.hitbox)
  for (let i = 0; p.height && i < 60; i++) m.step(idle)
  assert.equal(jumpFrame(p, m.tick, 1)?.phase, 'land')
  m.step([input([], ['jab']), input()])
  assert.equal(p.action?.key, 'jab')
  assert.equal(p.action?.age, 0)
  assert.equal(jumpFrame(p, m.tick, 1), undefined)
})

test('Hitstop pauses the flight clock and late input replay confirms one landing', () => {
  const m = duel()
  m.step([jump, input()])
  const first = jumpFrame(m.players[0], m.tick, 1)
  m.freeze = 5
  for (let i = 0; i < 5; i++) {
    m.step(idle)
    assert.deepEqual(jumpFrame(m.players[0], m.tick, 1), first)
  }
  const net = new Rollback(duel(), 0)
  const sounds = []
  for (let t = 0; t < 60; t++) {
    assert.ok(net.advance(0))
    if (t >= 5) assert.ok(net.receive(t - 5, t === 5 ? encode(jump) : 0))
    sounds.push(...net.drain().map((e) => e.kind))
  }
  assert.deepEqual(sounds, ['takeoff', 'land'])
})
