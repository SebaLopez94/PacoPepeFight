import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { sprite, visibleAction } from '../src/animation.ts'
import { defaults, input, churumbel, poses, rules } from '../src/content.ts'
import type { Attack, Button, Profile } from '../src/content.ts'
import { roster } from '../src/roster.ts'
import { coca } from '../src/coca.ts'
import { aj, sneezeCel } from '../src/aj.ts'

const idle = [input(), input()]
function duel(f: Profile = churumbel, gap = 60) {
  const m = new Match('versus', defaults(), [f, f])
  m.phase = 'playing'
  m.players[0].x = 110
  m.players[1].x = 110 + gap
  return m
}

test('Both players can use a super on the first tick of training', () => {
  const m = new Match('training', defaults())
  m.step([input([], ['super']), input([], ['super'])])
  for (const p of m.players) assert.equal(p.action?.key, 'super')
})

test('Simultaneous hits use the same pre-impact rage and crouch state', () => {
  const m = duel()
  for (const p of m.players) p.hp = rules.life * rules.rageThreshold
  const low = input(['down'], ['jab'])
  m.step([low, low])
  for (let i = 0; i < churumbel.moves.jab.start; i++) m.step(idle)
  for (const p of m.players) {
    assert.equal(p.hp, 252)
    assert.equal(p.reaction?.low, true)
  }
})

test('Jump plus kick on takeoff uses the aerial attack, then lands cleanly', () => {
  for (const f of roster) {
    const m = duel(f, 400),
      p = m.players[0]
    m.step([input(['right'], ['up', 'kick']), input()])
    assert.equal(sprite(p, m), 'jump')
    for (let i = 0; i < f.moves.kick.start; i++) m.step(idle)
    assert.equal(sprite(p, m), 'flying')
    assert.ok(p.x > 110)
    for (let i = 0; i < 55; i++) m.step(idle)
    assert.equal(sprite(p, m), 'idle')
  }
})

test('A ground special stays grounded when jump is pressed on the same tick', () => {
  const m = duel(aj, 300)
  m.step([input([], ['up', 'special']), input()])
  for (let i = 0; i < aj.moves.slipper.start; i++) m.step(idle)
  assert.equal(m.players[0].height, 0)
  assert.equal(m.shots.length, 1)
})

test('Coca uses the laptop poses during his taunt, including with down held', () => {
  const m = duel(coca)
  const sequence = []
  m.step([input(['down'], ['taunt']), input()])
  for (let i = 0; i < 50; i++) {
    const pose = sprite(m.players[0], m)
    if (sequence.at(-1) !== pose) sequence.push(pose)
    m.step(idle)
  }
  assert.deepEqual(sequence, ['chair', 'laptop', 'cast', 'laptop', 'chair', 'idle'])
})

test('A heavy knockdown shows the fall and a crouched recovery before standing', () => {
  const m = duel()
  m.step([input([], ['heavy']), input()])
  const frames = []
  for (let i = 0; i < 70; i++) {
    m.step(idle)
    const pose = sprite(m.players[1], m)
    if (frames.at(-1) !== pose) frames.push(pose)
  }
  assert.deepEqual(frames, ['idle', 'hurt', 'ko', 'low', 'idle'])
})

test('A KO by tissue keeps the actual bed frame, without a second active attack', () => {
  const m = duel(aj)
  m.players[1].hp = 1
  m.step([input([], ['special']), input()])
  for (let i = 0; i < aj.moves.slipper.start; i++) m.step(idle)
  const p = m.players[0]
  assert.equal(m.phase, 'outro')
  assert.equal(p.action, undefined)
  assert.equal(sneezeCel(visibleAction(p, m)!.age - aj.moves.slipper.start), 9)
  for (let i = 0; i < 18; i++) m.step(idle)
  assert.equal(visibleAction(p, m), undefined)
  assert.equal(sprite(p, m), 'victory')
})

const commands: Record<Attack, Button[]> = {
  jab: ['jab'],
  punch: ['punch'],
  kick: ['kick'],
  heavy: ['heavy'],
  grab: ['jab', 'kick'],
  upper: ['down', 'special'],
  slipper: ['special'],
  ram: ['right', 'special'],
  taunt: ['taunt'],
  super: ['super'],
}
test('Every strike starts on its original contact frame and holds it for the full hit window', () => {
  for (const f of roster) {
    for (const key of ['jab', 'punch', 'kick', 'heavy', 'upper', 'grab'] as const) {
      const m = duel(f, 420)
      const move = f.moves[key]
      const expected = f.id !== 'juan' && key === 'punch' ? 'cross' : move.pose
      const press = input(commands[key], commands[key])
      m.step([press, press])
      for (let age = 0; age < move.start + move.active; age++) {
        for (const p of m.players) {
          assert.equal(p.action?.age, age)
          const pose = sprite(p, m)
          assert.equal(Boolean(p.hitbox), age >= move.start)
          if (age < move.start) continue
          assert.equal(pose, expected, f.id + ' ' + key)
        }
        m.step(idle)
      }
    }
  }
})

test('Attacks use one continuous extension without a second punch during recovery', () => {
  for (const f of roster) {
    for (const key of ['jab', 'punch', 'kick', 'heavy'] as const) {
      for (const variant of ['standing', 'low', 'air']) {
        const m = duel(f, 420)
        const p = m.players[0]
        const pressed: Button[] = variant === 'air' ? ['up', key] : [key]
        m.step([input(variant === 'low' ? ['down'] : [], pressed), input()])
        const frames = []
        while (p.action && frames.length < 60) {
          frames.push(sprite(p, m))
          m.step(idle)
        }
        const { start, active } = f.moves[key]
        const contact = frames[start]
        const label = [f.id, key, variant].join(' ')
        assert.ok(contact, label)
        assert.equal(frames.indexOf(contact), start, label)
        assert.ok(
          frames.slice(start, start + active).every((pose) => pose === contact),
          label,
        )
        const end = frames.lastIndexOf(contact)
        assert.ok(
          frames.slice(start, end + 1).every((pose) => pose === contact),
          label,
        )
        if (key === 'punch' && f.id !== 'juan') assert.ok(!frames.includes('punch'), label)
      }
    }
  }
})

for (const f of roster) {
  test(f.name + ' • every action uses a valid atlas cell and returns to idle', () => {
    for (const [key, buttons] of Object.entries(commands)) {
      const m = duel(f, 460),
        p = m.players[0]
      p.energy = 100
      m.step([input(buttons, buttons), input()])
      assert.equal(p.action?.key, key)
      for (let i = 0; i < 180 && p.action; i++) {
        const pose = sprite(p, m)
        assert.ok(poses[pose] >= 0 && poses[pose] < 3 * f.rows, key + ' ' + pose)
        m.step(idle)
      }
      assert.equal(p.action, undefined)
      if (p.angry) {
        assert.equal(sprite(p, m), 'fedUp')
        while (p.temper) m.step(idle)
      }
      assert.equal(sprite(p, m), 'idle')
    }
  })
  test(f.name + ' • KO holds the same final strike as the nonlethal super', () => {
    const normal = duel(f),
      ko = duel(f)
    ko.players[1].hp = 300
    for (const m of [normal, ko]) {
      m.players[0].energy = 100
      m.step([input([], ['super']), input()])
      for (let i = 0; i < 200 && !m.finale; i++) m.step(idle)
    }
    assert.equal(ko.finale?.ko, true)
    assert.equal(normal.finale?.ko, false)
    assert.equal(sprite(ko.players[0], ko), sprite(normal.players[0], normal))
    assert.equal(ko.players[0].hitbox, undefined)
  })
}
