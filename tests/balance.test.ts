import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'
import type { Attack, Button, Profile } from '../src/content.ts'
import { aj } from '../src/aj.ts'
import { roster } from '../src/roster.ts'
import { comboButtons } from '../src/styles.ts'

// Enter the next move during hitstop. The corner deliberately removes
// pushback as an escape so this also catches repeatable link loops.
function corner(f: Profile, side: number, sequence: Attack[], block = false) {
  const m = new Match('versus', defaults(), [f, f])
  m.phase = 'playing'
  const p = m.players[side],
    t = m.players[1 - side]
  t.x = side ? rules.edge : rules.width - rules.edge
  p.x = t.x - 55 * p.face
  p.energy = rules.maxEnergy
  const strikes: Attack[] = []
  const damage: number[] = []
  const guard = input(block ? [side ? 'left' : 'right'] : [])
  let next: Attack | undefined = sequence[0]
  for (let frame = 0; frame < 245; frame++) {
    const buttons: Button[] = !next ? [] : next === 'super' ? ['super'] : comboButtons[next]!
    const command = input(buttons, buttons)
    next = undefined
    const hp = t.hp
    m.step(side ? [guard, command] : [command, guard])
    for (const e of m.events) {
      if (e.kind !== 'hit' && e.kind !== 'block') continue
      strikes.push(e.attack!)
      damage.push(hp - t.hp)
      next = sequence[strikes.length]
    }
  }
  return { strikes, damage }
}

test('AJ must leave a gap if he restarts the kick instead of finishing the sneeze', () => {
  for (const side of [0, 1]) {
    const { strikes } = corner(aj, side, ['kick', 'jab', 'kick', 'jab', 'kick', 'jab'])
    assert.deepEqual(strikes, ['kick', 'jab', 'kick'])
  }
})

test('A blocked jab cannot be cancelled by pressing punch during hitstop', () => {
  for (const f of roster)
    for (const side of [0, 1]) {
      const { strikes, damage } = corner(f, side, ['jab', 'punch'], true)
      assert.deepEqual(strikes, ['jab'], f.id)
      assert.deepEqual(damage, [0], f.id)
    }
})

test('Supers scale once across all beats and spenders still beat meterless routes', () => {
  for (const f of roster)
    for (const side of [0, 1]) {
      const linked = corner(f, side, ['jab', 'punch', 'super'])
      const free = corner(f, side, ['jab', 'punch', 'upper', 'jab', 'heavy'])
      const raw = corner(f, side, ['super'])
      const total = (a: number[]) => a.reduce((x, y) => x + y, 0)
      assert.deepEqual(linked.strikes, ['jab', 'punch', ...raw.strikes], f.id)
      assert.equal(raw.strikes.length, f.moves.super.active / f.moves.super.beat!, f.id)
      assert.equal(free.strikes.length, 5, f.id)
      assert.ok(total(linked.damage) > total(free.damage), f.id)
      assert.ok(total(linked.damage) < rules.life * 0.45, f.id)
      assert.ok(total(free.damage) < rules.life * 0.35, f.id)
      if (f.ability !== 'interest') {
        // Seba's compounding bonus also counts the two prior hits.
        raw.damage.forEach((value, i) => {
          assert.ok(Math.abs(value * rules.comboScale ** 2 - linked.damage[i + 2]) <= 1, f.id)
        })
      }
    }
})
