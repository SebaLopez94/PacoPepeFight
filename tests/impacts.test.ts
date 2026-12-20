import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import type { Button } from '../src/content.ts'
import { Controllers } from '../src/gamepads.ts'

const idle = [input(), input()]
function duel(distance = 60) {
  const m = new Match('versus', defaults())
  m.phase = 'playing'
  m.players[0].x = 220
  m.players[1].x = 220 + distance
  return m
}

test('Hitstop pauses movement and clock exactly once, with the spark inside both boxes', () => {
  const strikes: [Button[], number][] = [
    [['jab'], 2],
    [['kick'], 3],
    [['punch'], 5],
    [['heavy'], 7],
    [['down', 'kick'], 3],
    [['down', 'special'], 8],
    [['right', 'special'], 6],
  ]
  for (const [buttons, duration] of strikes) {
    for (const side of [0, 1]) {
      const m = duel()
      const keys = idle.slice()
      const commands = buttons.map((k) => (side && k === 'right' ? 'left' : k))
      keys[side] = input(commands, commands)
      m.step(keys)
      for (let i = 0; i < 30 && !m.freeze; i++) m.step(idle)
      assert.equal(m.freeze, duration)
      const event = m.events.find((e) => e.kind === 'hit')!
      assert.equal(event.direction, side ? -1 : 1)
      const attacker = m.players[side],
        target = m.players[1 - side]
      for (const box of [attacker.hitbox!, target.hurtbox]) {
        assert.ok(event.x >= box.x && event.x <= box.x + box.w)
        assert.ok(event.y >= box.y && event.y <= box.y + box.h)
      }
      assert.equal(!!attacker.action?.kickback, duration >= 5)
      const { clock, tick } = m
      const { x, y, hp } = target
      for (let n = 0; n < duration; n++) {
        m.step(idle)
        assert.deepEqual([m.tick, m.clock, target.x, target.y, target.hp], [tick, clock, x, y, hp])
        assert.equal(m.events.length, 0)
      }
      m.step(idle)
      assert.equal(m.tick, tick + 1)
      assert.equal(m.clock, clock - 1)
    }
  }
})

test('Counter interrupts startup, accepts an early follow-up, and has a stronger pause than guard', () => {
  const m = duel()
  m.step([input([], ['jab']), input([], ['heavy'])])
  for (let i = 0; i < 4; i++) m.step(idle)
  assert.equal(m.freeze, 9)
  assert.ok(m.events.some((e) => e.counter))
  m.step([input([], ['punch']), input()])
  while (m.freeze) m.step(idle)
  m.step(idle)
  assert.equal(m.players[0].action?.key, 'punch')
  const block = duel()
  const guard = input(['right'])
  block.step([input([], ['heavy']), guard])
  for (let i = 0; i < 13; i++) block.step([input(), guard])
  assert.equal(block.freeze, 4)
  assert.equal(block.players[1].hp, rules.life)
  assert.ok(block.events.some((e) => e.kind === 'block'))
})

test('A projectile keeps its direction even after its owner crosses behind the defender', () => {
  const m = duel()
  const target = m.players[1]
  m.shots.push({ owner: 0, x: target.x + 36, y: target.y - 78, dx: -6, life: 3 })
  m.step(idle)
  const e = m.events.find((e) => e.kind === 'hit')!
  assert.equal(e.direction, -1)
  assert.equal(e.y, target.y - 78)
  assert.ok(target.recoil < 0)
  assert.equal(m.freeze, 4)
})

test('Final hit holds before the wipe, then resumes without a second freeze', () => {
  for (const hp of [1, rules.life]) {
    const m = duel()
    m.players[1].hp = hp
    m.players[0].energy = 100
    m.step([input([], ['super']), input()])
    for (let n = 0; n < 180 && !m.finale; n++) m.step(idle)
    assert.equal(m.freeze, 12)
    for (let n = 0; n < 12; n++) {
      m.step(idle)
      assert.equal(m.finale?.age, 0)
      assert.equal(m.players[1].height, 0)
    }
    m.step(idle)
    assert.equal(m.finale?.age, 1)
    assert.equal(m.freeze, 0)
  }
})

test('Rumble follows the local seat, favours the victim and coalesces confirmed impacts', () => {
  const pads = new Controllers()
  const log: number[][] = [[], []]
  const devices = [0, 1].map((index) => ({
    index,
    connected: true,
    id: 'Xbox',
    mapping: 'standard' as const,
    buttons: [],
    axes: [],
    vibrationActuator: {
      playEffect: async (_type: string, p: { duration: number }) => {
        log[index].push(p.duration)
      },
    },
  }))
  pads.poll(devices)
  const hit = { kind: 'hit' as const, player: 1, x: 300, y: 180, force: 1 }
  pads.feedback([hit, { ...hit, force: 0.3 }])
  assert.ok(log[0][0] < log[1][0])
  pads.feedback([hit], 1)
  assert.equal(log[0][1], log[1][0])
  pads.feedback([{ ...hit, kind: 'swing' }])
  assert.deepEqual(
    log.map((p) => p.length),
    [2, 1],
  )
  pads.swap()
  pads.feedback([hit], 0)
  assert.equal(log[1][1], log[0][0])
  pads.poll([])
  pads.feedback([hit])
  assert.deepEqual(
    log.map((p) => p.length),
    [2, 2],
  )
})
