import test from 'node:test'
import assert from 'node:assert/strict'
import { Selection, roster } from '../src/ui/roster.ts'
import { churumbel, palette } from '../src/core/content.ts'
import { aj } from '../src/fighters/aj.ts'
import { seba } from '../src/fighters/seba.ts'
import { pilar } from '../src/fighters/pilar.ts'
import { lazaro } from '../src/fighters/lazaro.ts'
import { coca } from '../src/fighters/coca.ts'
import { juan } from '../src/fighters/juan.ts'
import { emilio } from '../src/fighters/emilio.ts'
import { paco } from '../src/fighters/paco.ts'
import { fede } from '../src/fighters/fede.ts'

test('each classic fighter uses a distinct alternate palette in a mirror match', () => {
  const palettes = [
    [churumbel, 'churumbelRuby'],
    [aj, 'ajPurple'],
    [coca, 'cocaCoral'],
    [seba, 'sebaJade'],
    [pilar, 'pilarMint'],
    [lazaro, 'lazaroViolet'],
    [juan, 'juanBlue'],
    [emilio, 'emilioRed'],
    [paco, 'pacoPlum'],
    [fede, 'fedeViolet'],
  ] as const
  for (const [fighter, color] of palettes) {
    const id = fighter.id
    assert.ok(roster.includes(fighter), id)
    const other = fighter === churumbel ? aj : churumbel
    assert.equal(palette([other, fighter], 1), id)
    assert.equal(palette([fighter, fighter], 0), id)
    assert.equal(palette([fighter, fighter], 1), color)
  }
})

test('CPU and training cycle through exactly the supplied opponents then wrap to the first', () => {
  for (const fighters of [roster, [churumbel, seba]]) {
    for (const mode of ['cpu', 'training'] as const) {
      const selection = new Selection(fighters)
      selection.reset(mode)
      for (const opponent of [...fighters, fighters[0]]) {
        assert.equal(selection.picks[0], churumbel)
        assert.equal(selection.picks[1], opponent, mode + ' / ' + opponent.name)
        selection.cycleOpponent()
      }
    }
  }
})

test('empty cells cannot be locked and local cursors are independent', () => {
  const s = new Selection()
  s.move(1, 'up')
  s.move(1, 'left')
  assert.deepEqual(s.positions, [0, 11])
  assert.equal(s.lock(1), false)
  assert.equal(s.available, false)
  s.move(1, 'right')
  s.move(1, 'down')
  assert.equal(s.lock(1), true)
  s.move(1, 'right')
  assert.equal(s.available, true)
  s.move(0, 'left')
  assert.deepEqual(s.positions, [3, 0])
  s.reset('versus')
  assert.equal(s.picks[0], churumbel)
  assert.equal(s.picks[1], aj)
  s.reset('cpu')
  assert.deepEqual(s.ready, [false, true])
})
