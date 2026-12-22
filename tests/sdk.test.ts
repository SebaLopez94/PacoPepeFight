import test from 'node:test'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import {
  catalog,
  checkPack,
  contract,
  hostPage,
  previewPack,
  samplePack,
  simulateFight,
  type GamePack,
} from '../sdk/index.ts'
import * as sdk from '../sdk/index.ts'
import { parseHost } from '../src/core/host.ts'

// Games like the ones a customer already owns. Do not edit them to make a change pass:
// a failure here means existing games would stop working.
const packs = globSync('tests/fixtures/packs/*.json').map(
  (file) => [file, JSON.parse(readFileSync(file, 'utf8')) as GamePack] as const,
)

test('the public entry point keeps its names', () => {
  assert.deepEqual(Object.keys(sdk).sort(), [
    'catalog',
    'checkPack',
    'contract',
    'hostPage',
    'limits',
    'previewPack',
    'samplePack',
    'simulateFight',
  ])
  assert.match(contract.release, /^\d+\.\d+\.\d+$/)
  assert.ok(readFileSync('CHANGELOG.md', 'utf8').includes('## ' + contract.release + '\n'))
})

test('games that already exist still load, animate and finish a match', () => {
  assert.equal(packs.length, 2)
  for (const [file, pack] of packs) {
    assert.deepEqual(checkPack(structuredClone(pack)), pack, file)
    const { hz, fighters } = previewPack(pack)
    assert.equal(hz, 60)
    for (const [i, f] of fighters.entries()) {
      assert.equal(f.ability, pack.fighters[i].combat.ability)
      assert.equal(Object.keys(f.moves).length, 10)
      for (const move of Object.values(f.moves)) {
        assert.equal(move.frames.length, move.start + move.active + move.recovery)
        // The impact drawing is held for as long as the hit is live.
        assert.equal(new Set(move.frames.slice(move.start, move.start + move.active)).size, 1)
      }
      assert.equal(f.moves.taunt.contact, 'gesture')
      assert.equal(f.moves.special.contact === 'projectile', f.special === 'projectile')
      assert.equal(typeof f.moves.jab.contact, 'object')
    }
    const pairs = fighters.flatMap((_, a) => fighters.slice(a + 1).map((_, b) => [a, a + 1 + b]))
    for (const pair of pairs) {
      const result = simulateFight(pack, { pair })
      assert.ok(result.finished, file + ' ' + pair)
      assert.ok(result.winner >= 0 && result.hits.every((n) => n > 0), JSON.stringify(result))
    }
  }
})

test('names chosen by the customer reach the preview', () => {
  const [, pack] = packs.find(([, p]) => p.gameId === 'bar-central')!
  const [marisa, , lola] = previewPack(pack).fighters
  assert.equal(marisa.moves.special.name, 'Café con hielo')
  assert.deepEqual(marisa.labels, {
    passive: 'Prisa',
    combo: 'Tres paradas',
    payoff: '¡Llegué!',
    block: '¡Ni hablar!',
  })
  assert.equal(lola.special, 'lunge')
  assert.ok(marisa.clips.idle.frames.length && marisa.clips.lowKick.contact > 0)
})

test('every ability and ultimate in the catalog can finish a match, and results repeat', () => {
  const game = samplePack()
  game.fighters = game.fighters.slice(0, 2)
  for (const f of game.fighters) delete f.dialogue.rivals
  const { abilities, ultimates } = catalog()
  for (const { id } of abilities)
    for (const ultimate of ultimates) {
      game.fighters[0].combat = { ability: id, ultimate }
      const result = simulateFight(game, { seed: 9 })
      assert.ok(result.finished, id + ' ' + ultimate)
      assert.deepEqual(simulateFight(game, { seed: 9 }), result)
    }
  assert.throws(() => simulateFight(game, { pair: [0, 7] }), /Unknown fighters/)
})

test('a site can only set its base path and guest seat in the player', () => {
  const page = readFileSync('src/ui/template.html', 'utf8')
  const html = hostPage(page, { base: '/test/abc_-1', seat: true })
  assert.ok(html.includes('{"base":"/test/abc_-1","seat":true}'))
  assert.equal(hostPage(html, {}).includes('{"base":"","seat":false}'), true)
  for (const base of ['//evil.example', 'https://evil.example', '/a/', '/../a', '/<b>'])
    assert.throws(() => hostPage(page, { base }), /base/)
  assert.throws(() => parseHost({ script: 'x' }), /options/)
  assert.throws(() => hostPage('<html></html>', {}), /no host options/)
})
