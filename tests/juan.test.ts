import test from 'node:test'
import assert from 'node:assert/strict'
import { startDuel, frames } from './helpers/duel.ts'
import { input, churumbel, rules } from '../src/core/content.ts'
import { sprite } from '../src/animation/animation.ts'
import { releaseFrame } from '../src/combat/exchanges.ts'
import { juan, outbursts, patience } from '../src/fighters/juan.ts'

function duel() {
  return startDuel({ left: 240, gap: 50, fighters: [juan, churumbel] })
}
test('Juan stays silent until the third clean hit and calms down after seven seconds', () => {
  const m = duel(),
    [p, t] = m.players
  m.step([input([], ['taunt']), input()])
  frames(m, 90)
  assert.equal(t.speechTime, 0)
  assert.equal(p.speechTime, 0)
  m.step([input(), input([], ['taunt'])])
  frames(m, 95)
  assert.equal(p.speechTime, 0)
  const jab = input([], ['jab'])
  m.step([input(['left']), jab])
  for (let i = 0; i < 4; i++) m.step([input(['left']), input()])
  assert.ok(p.guard)
  assert.equal(p.patienceHits, 0)
  frames(m, 35)
  for (let i = 1; i <= 3; i++) {
    t.x = p.x + 52
    m.step([input(), jab])
    frames(m, 4)
    assert.equal(p.angry, i === 3)
    assert.equal(p.speech, i === 3 ? outbursts[0] : '')
    if (i !== 3) frames(m, 35)
  }
  assert.equal(p.temper, patience.duration)
  frames(m, rules.hitstop.jab + patience.duration - 1)
  assert.equal(sprite(p, m), 'fedUp')
  m.step([input(), input()])
  assert.equal(sprite(p, m), 'idle')
  assert.equal(p.rage, false)
  assert.equal(p.patienceHits, 0)
})
test('Juan uses palms at all heights and throws no projectile', () => {
  for (const angry of [false, true])
    for (const key of ['jab', 'kick', 'heavy', 'punch'] as const) {
      for (const height of ['standing', 'low', 'air']) {
        const m = duel(),
          p = m.players[0]
        if (angry) p.temper = 150
        m.step([
          input(height === 'low' ? ['down'] : [], height === 'air' ? ['up', key] : [key]),
          input(),
        ])
        frames(m, p.moves[key].start)
        assert.ok(
          [
            'slap',
            'backhand',
            'smack',
            'doublePalm',
            'lowSlap',
            'lowBackhand',
            'flying',
            'angryLowSlap',
            'angryAir',
            'angrySlap',
            'angryBackhand',
          ].includes(sprite(p, m)),
        )
      }
    }
  const m = duel(),
    [p, t] = m.players
  t.x = p.x + 134
  m.step([input([], ['special']), input()])
  for (let n = 0; n < 40; n++) {
    m.step([input(), input()])
    assert.equal(m.shots.length, 0)
  }
  assert.equal(t.condition?.kind, 'timeout')
  const energy = t.energy
  t.gain(15)
  assert.equal(t.energy, energy)
  frames(m, 230)
  t.gain(15)
  assert.equal(t.energy, energy + 15)
})
test('The angry grab uses the food line and the super starts a fresh outburst', () => {
  const m = duel(),
    [p, t] = m.players
  p.temper = 90
  m.step([input(['jab', 'kick'], ['jab', 'kick']), input()])
  frames(m, p.moves.grab.start)
  assert.equal(m.grip?.owner, p.id)
  frames(m, releaseFrame)
  assert.equal(p.speech, outbursts[1])
  assert.equal(rules.life - t.hp, Math.round(p.moves.grab.power * rules.rageFactor))
  frames(m, 100)
  p.energy = 100
  m.step([input([], ['super']), input()])
  assert.equal(p.temper, patience.duration)
  assert.equal(p.speech, outbursts[2])
})
