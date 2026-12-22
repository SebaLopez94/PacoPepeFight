import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel } from './helpers/duel.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, churumbel, rules } from '../src/core/content.ts'
import { chamuyo, fede } from '../src/fighters/fede.ts'
import { sprite } from '../src/animation/animation.ts'
import { inflict, styles } from '../src/combat/styles.ts'

const idle = input()
function duel(gap: number) {
  return startDuel({ left: 220, gap, fighters: [fede, churumbel] })
}

test('Chamuyo rewards the completed taunt once, checking range at the end', () => {
  for (const gap of [chamuyo.reach, chamuyo.reach + 1]) {
    const m = duel(gap)
    const p = m.players[0]
    m.step([input([], ['taunt']), idle])
    const frames = new Set<string>()
    const { start, active, recovery } = fede.moves.taunt
    for (let tick = 0; tick < start + active + recovery; tick++) {
      assert.equal(p.action?.key, 'taunt')
      assert.equal(p.energy, 0)
      frames.add(sprite(p, m))
      m.step([idle, idle])
    }
    assert.equal(p.action, undefined)
    assert.deepEqual([...frames], ['wink', 'kiss', 'chat'])
    for (let i = 0; i < 10; i++) m.step([idle, idle])
    assert.equal(p.energy, gap <= chamuyo.reach ? chamuyo.energy : 0)
  }
})
test('Getting punched interrupts the taunt without paying the bonus', () => {
  const m = duel(57)
  const p = m.players[0]
  m.step([input([], ['taunt']), idle])
  for (let i = 0; i < 72; i++) m.step([idle, i === 9 ? input([], ['jab']) : idle])
  assert.ok(p.hp < rules.life)
  assert.equal(p.energy, Math.ceil((rules.life - p.hp) / 7))
})
test('A crouching opponent ducks the mate thrown from the right', () => {
  const m = new Match('training', defaults(), [churumbel, fede])
  const down = input(['down'])
  const [target, p] = m.players
  m.step([down, input([], ['special'])])
  for (let i = 0; i < fede.moves.slipper.start; i++) m.step([down, idle])
  assert.equal(sprite(p, m), 'mate')
  assert.ok(m.shots[0].dx < 0 && m.shots[0].x < p.x)
  for (let i = 0; i < 110; i++) m.step([down, idle])
  assert.equal(target.hp, rules.life)
  assert.equal(target.condition, undefined)
  assert.equal(m.shots.length, 0)
})
test('Scalding slows only forward steps and expires normally', () => {
  const m = new Match('training', defaults(), [fede, fede])
  const t = m.players[1]
  t.condition = inflict(styles.fede, undefined, false)
  m.step([idle, input(['left'])])
  assert.equal(t.vx, -rules.walk * 0.75)
  m.step([idle, input(['right'])])
  assert.equal(t.vx, rules.retreat)
  for (let i = 0; i < 210; i++) m.step([idle, idle])
  assert.equal(t.condition, undefined)
})
