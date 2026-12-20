import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import type { Button } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { fallStyle, flightProgress } from '../src/falls.ts'
import { riseTicks } from '../src/gaits.ts'
import { Rollback, encode } from '../src/rollback.ts'

const idle = [input(), input()]

function contact(buttons: Button[], block = false, finish = false, side = 0) {
  const m = new Match('versus', defaults(), [roster[0], roster[3]])
  m.phase = 'playing'
  m.players[0].x = 220
  m.players[1].x = 276
  const p = m.players[1 - side]
  if (finish) p.hp = 1
  for (let frame = 0; frame < 32 && !m.freeze; frame++) {
    const keys = idle.slice()
    if (!frame) keys[side] = input(buttons, buttons)
    if (block) keys[1 - side] = input([side ? 'left' : 'right'])
    m.step(keys)
  }
  assert.ok(m.freeze > 0)
  return { m, p }
}

test('Contact selects the reaction on either side before crouch is cleared', () => {
  const cases: [Button[], string][] = [
    [['jab'], 'face'],
    [['down', 'punch'], 'body'],
    [['down', 'jab'], 'body'],
    [['down', 'kick'], 'leg'],
    [['down', 'heavy'], 'leg'],
    [['down', 'special'], 'upper'],
    [['punch'], 'stagger'],
  ]
  for (const side of [0, 1])
    for (const [buttons, response] of cases) {
      const { m, p } = contact(buttons, false, false, side)
      assert.equal(p.reaction?.response, response)
      const snapshot = structuredClone(p.reaction)
      while (m.freeze) m.step(idle)
      assert.deepEqual(p.reaction, snapshot)
    }
})

test('A guarded heavy spends only the block interval and never starts a fall', () => {
  const { m, p } = contact(['heavy'], true)
  assert.equal(p.reaction?.response, 'guard')
  assert.equal(p.hp, rules.life)
  assert.equal(p.reaction?.launch, undefined)
  for (let i = 0; i < 20; i++) m.step(idle)
  assert.equal(p.reaction, undefined)
  assert.equal(p.guard, 0)
})

test('The bounce produces one landing and the first actionable tick can interrupt getting up', () => {
  for (const command of ['up', 'jab', 'left', 'down'] as const) {
    const { m, p } = contact(['down', 'special'])
    const start = m.tick
    let contacts = 0
    for (let i = 0; i < 60 && p.stun; i++) {
      m.step(idle)
      contacts += m.events.filter((e) => e.kind === 'land' && e.player === p.id).length
    }
    assert.equal(m.tick - start, m.players[0].moves.upper.stun)
    assert.equal(contacts, 1)
    assert.equal(p.down, false)
    assert.ok(p.reaction?.grounded !== undefined)
    m.step([input(), input([command], [command])])
    assert.equal(p.reaction, undefined)
    if (command === 'up') assert.ok(p.height > 0)
    if (command === 'jab') assert.equal(p.action?.key, 'jab')
    if (command === 'left') assert.ok(p.vx < 0)
    if (command === 'down') assert.equal(p.low, true)
  }
})

test('The idle get-up ends, while a finishing hit leaves the opponent down', () => {
  for (const ko of [false, true]) {
    const { m, p } = contact(['heavy'], false, ko)
    let landings = 0
    for (let i = 0; i < 90; i++) {
      m.step(idle)
      if (m.events.some((e) => e.kind === 'land' && e.player === p.id)) landings++
    }
    assert.equal(landings, 1)
    assert.equal(p.height, 0)
    assert.equal(p.down, ko)
    assert.equal(p.reaction !== undefined, ko)
    if (ko) assert.ok(p.reaction!.grounded! > 12)
  }
})

test('Launch, sweep, drive and throw travel forward through one ground contact, including slow KO', () => {
  const cases: [Button[], string][] = [
    [['down', 'special'], 'upper'],
    [['heavy'], 'drive'],
    [['down', 'heavy'], 'sweep'],
    [['jab', 'kick'], 'throw'],
  ]
  for (const [keys, style] of cases)
    for (const ko of [false, true]) {
      const { m, p } = contact(keys, false, ko)
      const r = p.reaction!
      assert.equal(fallStyle(r), style)
      let progress = 0,
        contacts = 0
      for (let i = 0; i < 100; i++) {
        m.step(idle)
        if (p.reaction && !m.freeze) {
          for (const f of [0.25, 0.5, 0.75, 1]) {
            const next = flightProgress(p, f)
            assert.ok(next >= progress - 1e-6 && next <= 1)
            progress = next
          }
        }
        for (const event of m.events)
          if (event.kind === 'land' && event.player === p.id) {
            assert.equal(event.attack, r.attack)
            assert.equal(p.height, 0)
            assert.equal(event.y, rules.ground)
            contacts++
          }
      }
      assert.equal(progress, 1)
      assert.equal(contacts, 1)
      if (!ko) assert.equal(r.grounded, riseTicks[p.profile.id])
      else assert.equal(p.down, true)
    }
})

test('Rollback confirms the knockdown sound once, even with a late sweep', () => {
  const game = new Match('versus', defaults())
  game.phase = 'playing'
  game.players[0].x = 240
  game.players[1].x = 306
  const net = new Rollback(game, 0)
  const sweep = encode(input(['down', 'heavy'], ['heavy']))
  const sounds = []
  for (let i = 0; i < 90; i++) {
    assert.ok(net.advance(0))
    if (i >= 6) assert.ok(net.receive(i - 6, i === 6 ? sweep : 0))
    sounds.push(...net.drain().filter((e) => e.kind === 'land'))
  }
  assert.equal(sounds.length, 1)
  assert.equal(sounds[0].attack, 'heavy')
  assert.equal(net.match.players[0].reaction, undefined)
})
