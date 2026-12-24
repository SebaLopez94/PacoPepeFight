import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { compilePack, parsePack } from '../src/packs/packs.ts'
import { defaults, input } from '../src/core/content.ts'
import { Match } from '../src/combat/combat.ts'
import kits from '../contracts/kits.json' with { type: 'json' }
import schema from '../contracts/game.schema.json' with { type: 'json' }

const catalog = JSON.parse(
  execFileSync(process.execPath, ['scripts/combat-catalog.mjs'], { encoding: 'utf8' }),
)

test('editors can discover the portable choices as JSON without private rig or move overrides', () => {
  assert.deepEqual(catalog.abilities.map(({ id }) => id).sort(), Object.keys(kits).sort())
  assert.deepEqual(catalog.ultimates, schema.$defs.combat.properties.ultimate.enum)
  assert.deepEqual(
    catalog.abilities.map(({ id }) => id),
    schema.$defs.combat.properties.ability.enum,
  )
  for (const entry of catalog.abilities)
    assert.deepEqual(Object.keys(entry).sort(), ['description', 'id', 'passive', 'special'])
  assert.equal(catalog.balanceVersion, schema.properties.balanceVersion.default)
  for (const key of ['schemaVersion', 'engineVersion'])
    assert.equal(catalog[key], schema.properties[key].const)
})

test('all catalog combinations agree with the simulated special and keep cosmetic labels cosmetic', () => {
  const game = JSON.parse(readFileSync('content/liga/game.json', 'utf8'))
  game.fighters = game.fighters.slice(0, 2)
  for (const f of game.fighters) delete f.dialogue.rivals
  for (const kit of catalog.abilities) {
    for (const ultimate of catalog.ultimates) {
      const first = game.fighters[0]
      first.combat = { ability: kit.id, ultimate }
      const { fighters } = compilePack(parsePack(game))
      const [fighter] = fighters
      assert.equal(fighter.passive, kit.passive)
      assert.equal(fighter.description, kit.description)
      first.combat.passive = 'Otro nombre'
      const renamed = compilePack(parsePack(game)).fighters[0]
      assert.deepEqual(renamed, { ...fighter, passive: 'Otro nombre' })

      const match = new Match('training', defaults(), fighters)
      const [a, b] = match.players
      const start = (a.x = 240)
      b.x = start + 360
      match.step([input([], ['special']), input()])
      for (let t = 0; t < fighter.moves.slipper.start + 4; t++) match.step([input(), input()])
      const scenario = kit.id + ' / ' + ultimate
      assert.equal(match.shots.length, kit.special === 'projectile' ? 1 : 0, scenario)
      if (kit.special === 'lunge') assert.ok(a.x > start, scenario)

      const finish = new Match('training', defaults(), fighters)
      finish.step([input([], ['super']), input()])
      assert.equal(finish.players[0].action?.key, 'super', scenario)
    }
  }
})
