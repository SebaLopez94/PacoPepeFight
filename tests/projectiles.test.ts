import test from 'node:test'
import assert from 'node:assert/strict'
import { churumbel, input, rules } from '../src/core/content.ts'
import { aj } from '../src/fighters/aj.ts'
import { seba } from '../src/fighters/seba.ts'
import { pilar } from '../src/fighters/pilar.ts'
import { lazaro } from '../src/fighters/lazaro.ts'
import { startDuel } from './helpers/duel.ts'

// Ticks from the command to the damage check at each tested distance.
const projectiles = [
  {
    fighter: aj,
    left: 110,
    gap: 240,
    deadline: aj.moves.slipper.start + 100,
    sound: 'sneeze',
    damage: 75,
  },
  { fighter: seba, left: 150, gap: 140, deadline: 100, sound: 'record', damage: 73 },
  { fighter: pilar, left: 150, gap: 130, deadline: 45, sound: 'throw', damage: 73 },
  { fighter: lazaro, left: 160, gap: 185, deadline: 130, sound: 'drone', damage: 76 },
] as const

const flightWindow = Math.max(...projectiles.map(({ deadline }) => deadline))

test('high projectiles launch once, hit standing targets and do no damage against crouch or guard', () => {
  for (const { fighter, left, gap, deadline, sound, damage } of projectiles) {
    for (const [stance, defense, expectedContacts] of [
      ['standing', input(), ['hit']],
      ['ducking', input(['down']), []],
      ['blocking', input(['right']), ['block']],
    ] as const) {
      const context = fighter.name + ' / ' + stance
      const m = startDuel({ left, gap, fighters: [fighter, churumbel] })
      const releases: number[] = []
      const contacts: string[] = []
      let maxCombo = 0
      const start = fighter.moves.slipper.start
      const expectedLife = rules.life - (stance === 'standing' ? damage : 0)
      m.step([input([], ['special']), defense])
      for (let tick = 1; tick <= flightWindow; tick++) {
        m.step([input(), defense])
        for (const event of m.events) {
          if (event.kind === sound) releases.push(tick)
          if (event.kind === 'hit' || event.kind === 'block') contacts.push(event.kind)
        }
        if (tick === deadline) assert.equal(m.players[1].hp, expectedLife, context)
        maxCombo = Math.max(maxCombo, m.players[0].combo)
      }
      assert.deepEqual(releases, [start], context)
      assert.deepEqual(contacts, expectedContacts, context)
      if (stance !== 'standing') assert.equal(maxCombo, 0, context)
      assert.equal(m.shots.length, 0, context)
    }
  }
})
