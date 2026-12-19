import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { sprite } from '../src/animation.ts'
import { churumbel, defaults, input, palette, rules } from '../src/content.ts'
import { roster } from '../src/roster.ts'

test('Churumbel occupies the first slot and has a distinct mirror palette', () => {
  assert.equal(roster[0], churumbel)
  assert.equal(churumbel.rows, 8)
  const pair = [churumbel, churumbel]
  assert.notEqual(palette(pair, 0), palette(pair, 1))
})
for (const side of [0, 1]) {
  test('J' + (side + 1) + ' points and shouts exactly on the projectile frame', () => {
    for (const distance of [49, 260]) {
      const match = new Match('versus', defaults())
      match.phase = 'playing'
      match.players[0].x = 110
      match.players[1].x = 110 + distance
      const p = match.players[side]
      const frames: string[] = []
      let sounds = 0
      for (let t = 0; t < 80; t++) {
        const keys = [input(), input()]
        if (!t) keys[side] = input([], ['special'])
        match.step(keys)
        const pose = sprite(p, match)
        if (frames.at(-1) !== pose) frames.push(pose)
        for (const e of match.events)
          if (e.kind === 'boom') {
            sounds++
            assert.equal(e.player, side)
            assert.equal(t, churumbel.moves.slipper.start)
            assert.equal(pose, 'finger')
            if (distance === 260) assert.equal(Math.sign(match.shots[0].dx), p.face)
          }
      }
      assert.equal(sounds, 1)
      assert.deepEqual(frames, ['windup', 'aim', 'finger', 'recoil', 'aim', 'guard', 'idle'])
      assert.equal(match.players[1 - side].hp, rules.life - churumbel.moves.slipper.power)
    }
  })
}
test('The fourth beat uses both hands and the finisher has one sound cue', () => {
  const match = new Match('training', defaults())
  match.players[1].x = match.players[0].x + 154
  const hits: string[] = []
  let climax = 0
  for (let t = 0; t < 175; t++) {
    match.step([t === 0 ? input([], ['super']) : input(), input()])
    for (const e of match.events) {
      if (e.kind === 'hit') hits.push(sprite(match.players[0], match))
      if (e.kind === 'climax') climax++
    }
  }
  assert.deepEqual(hits, ['finger', 'finger', 'finger', 'doubleShot'])
  assert.equal(climax, 1)
})
