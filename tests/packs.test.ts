import { readManifest, onlineScope } from '../src/packs/assets.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compilePack, parsePack, packScope, sharedArt } from '../src/packs/packs.ts'
import { clipFrame } from '../src/animation/atlas.ts'
import { styles } from '../src/combat/styles.ts'
import { Match } from '../src/combat/combat.ts'
import { Selection, roster } from '../src/ui/roster.ts'
import { defaults, input, moves } from '../src/core/content.ts'
import schema from '../contracts/game.schema.json' with { type: 'json' }
import kits from '../contracts/kits.json' with { type: 'json' }

const raw = () => JSON.parse(readFileSync('content/liga/game.json', 'utf8'))
test('packs reject unsafe markup, file paths, unsupported mechanics and broken references', () => {
  const changes: ((g: ReturnType<typeof raw>) => unknown)[] = [
    (g) => (g.schemaVersion = 1),
    (g) => (g.fighters[0].short = 'Voltio'),
    (g) => (g.fighters[0].attackNames.slipper = 'Descarga'),
    (g) => (g.fighters[0].dialogue.rivals['bot-2'] = ['a', 'b']),
    (g) => delete g.fighters[0].dialogue.rivals['bot-2'].reply,
    (g) => (g.fighters[0].combat.power = 999),
    (g) => (g.layouts.metal = { arcadeRows: 8 }),
    (g) => (g.layouts.metal.super = g.layouts.metal.ultimate),
    (g) => (g.layouts.metal.jab.contactFrame = 3),
    (g) => (g.gameId = 'current'),
    (g) => (g.fighters[0].id = 'constructor'),
    (g) => (g.fighters[0].identity.name = '"><img>'),
    (g) => (g.title = '</script>'),
    (g) => (g.fighters[0].appearance.atlas = '../outside.webp'),
    (g) => (g.fighters[0].appearance.portrait = 'https://example.org/a.png'),
    (g) => (g.fighters[0].appearance.projectile = 'bad\\file.webp'),
    (g) => (g.fighters[0].id = g.fighters[1].id),
    (g) => (g.fighters[0].combat.ability = 'none'),
    (g) => (g.fighters[0].attackNames.power = 999),
    (g) => (g.fighters[0].dialogue.rivals.missing = { opening: 'a', reply: 'b' }),
    (g) => (g.fighters[0].appearance.layout = 'constructor'),
    (g) => (g.fighters[0].dialogue.taunts = []),
    (g) => (g.fighters[0].appearance.effects[0].action = 'eval'),
    (g) => delete g.layouts.metal.ko,
    (g) => (g.layouts.metal.punch.contactFrame = 55),
    (g) => (g.layouts.metal.punch.frames = [-1]),
    (g) => (g.stages[1].image = g.stages[0].image),
    (g) => (g.engineVersion = '2'),
    (g) => (g.balanceVersion = 0),
    (g) => g.fighters.push(g.fighters[0]),
  ]
  for (const change of changes) {
    const game = raw()
    change(game)
    assert.throws(() => parsePack(game), /Contenido no válido/, String(change))
  }
})

test('both rosters use the same schema and only the built-in game can load arcade sheets', () => {
  const original = JSON.parse(readFileSync('content/paco/game.json', 'utf8'))
  assert.throws(() => parsePack(original), /gameId/)
  assert.throws(() => parsePack(raw(), 'builtin'), /gameId/)
  const game = parsePack(original, 'builtin')
  assert.equal(game.schemaVersion, 2)
  assert.equal(parsePack(raw()).schemaVersion, game.schemaVersion)
  assert.deepEqual(compilePack(game).fighters, roster)
  assert.deepEqual(new Set(schema.$defs.combat.properties.ability.enum), new Set(Object.keys(kits)))
  original.fighters[0].dialogue.rivals.aj.reply = ''
  assert.throws(() => parsePack(original, 'builtin'), /dialogue\.rivals\.aj\.reply/)
})

test('public move names select both the text and animation without mutating the manifest', () => {
  const data = raw()
  const fighter = data.fighters[0]
  fighter.identity.name = '123456789🚀X'
  fighter.attackNames.dashAttack = 'Carga'
  fighter.attackNames.uppercut = 'Gancho'
  const before = structuredClone(data)
  const { fighters } = compilePack(parsePack(data))
  assert.equal(fighters[0].short, '123456789🚀')
  assert.equal(fighters.find((f) => f.name === 'Trinquete')?.short, 'Trinqui')
  for (const [action, label] of [
    ['ram', 'dashAttack'],
    ['upper', 'uppercut'],
    ['super', 'ultimate'],
    ['slipper', 'special'],
  ] as const) {
    assert.equal(fighters[0].moves[action].name, fighter.attackNames[label])
    assert.deepEqual(fighters[0].sprites!.clips[action], data.layouts.metal[label])
  }
  assert.deepEqual(data, before)
})
test('new identities never mutate the original fighters or inherit their dialogue', () => {
  const game = parsePack(raw())
  const { fighters, sources } = compilePack(game)
  assert.equal(fighters.length, 20)
  assert.equal(new Set(fighters.map((f) => f.ability)).size, 10)
  for (const f of fighters) {
    assert.ok(!roster.some((r) => r.id === f.id))
    assert.ok(f.colors.every((k) => sources[k]))
    assert.ok(sources[f.portrait])
    const original = roster.find((r) => r.ability === f.ability)
    assert.ok(original && f.style)
    assert.equal(f.style.kind, styles[original.id].kind)
  }
  const match = new Match('training', defaults(), fighters.slice(0, 2))
  match.step([input([], ['taunt']), input()])
  assert.match(match.players[0].speech, /Tuerca/)
  assert.equal(roster[0].name, 'Churumbel')
  assert.notEqual(fighters[0].moves.super.name, roster[0].moves.super.name)
  assert.notEqual(packScope(game), packScope({ ...game, contentVersion: game.contentVersion + 1 }))
})
test('contact cell is pinned through the full active window', () => {
  const clip = { frames: [3, 7, 9, 10, 12], contactFrame: 2 }
  const m = moves.heavy
  assert.equal(clipFrame(clip, 0, m), 3)
  assert.equal(clipFrame(clip, m.start - 1, m), 7)
  for (let tick = m.start; tick < m.start + m.active; tick++) assert.equal(clipFrame(clip, tick, m), 9)
  assert.equal(clipFrame(clip, m.start + m.active + m.recovery - 1, m), 12)
})
test('partial rows always navigate to a playable fighter, even with two or twenty fighters', () => {
  const { fighters } = compilePack(parsePack(raw()))
  for (let length = 2; length <= 20; length++) {
    const sel = new Selection(fighters.slice(0, length))
    for (let i = 0; i < length; i++)
      for (const dir of ['left', 'right', 'up', 'down'] as const) {
        sel.positions[0] = i
        sel.move(0, dir)
        assert.ok(sel.available)
      }
  }
})
test('all twenty fighters can hit, take damage and activate their configured ultimate', () => {
  const { fighters } = compilePack(parsePack(raw()))
  for (let i = 0; i < fighters.length; i++) {
    const m = new Match('versus', defaults(), [fighters[i], fighters[(i + 1) % fighters.length]])
    m.phase = 'playing'
    const [a, b] = m.players
    a.x = 280
    b.x = 330
    a.energy = 100
    const before = b.hp
    m.step([input(['super'], ['super']), input()])
    assert.equal(a.action?.key, 'super')
    for (let n = 0; n < 200; n++) m.step([input(), input()])
    assert.ok(b.hp < before, a.profile.name)
    assert.ok(Number.isFinite(a.x) && Number.isFinite(b.x))
  }
})

test('readManifest measures bytes, accepts a split Unicode character and stops at the limit', async () => {
  const game = raw()
  game.title = 'Álvaro y 純'
  const json = JSON.stringify(game)
  const bytes = new TextEncoder().encode(json)
  const position = bytes.indexOf(195) + 1
  const body = new ReadableStream({
    start(c) {
      c.enqueue(bytes.slice(0, position))
      c.enqueue(bytes.slice(position))
      c.close()
    },
  })
  assert.equal((await readManifest(new Response(body))).title, game.title)
  await assert.rejects(readManifest(new Response('ñ'.repeat(260000))), /demasiado grande/)
})

test('online compatibility changes when roster order changes without bumping the version', async () => {
  const game = parsePack(raw())
  const scope = await onlineScope(game)
  assert.equal(await onlineScope(structuredClone(game)), scope)
  game.fighters.reverse()
  assert.notEqual(await onlineScope(game), scope)
})

test('entirely custom stages need no classic graphics, while stock stages keep all variants', () => {
  const game = parsePack(raw())
  const stage = game.stages[0]
  assert.equal(sharedArt([{ ...stage, ambient: false }]).size, 0)
  const stock = game.stages[1]
  assert.deepEqual(
    sharedArt([stock]),
    new Set([
      'street',
      stock.image,
      stock.image + 'Wide',
      stock.image + 'Late',
      stock.image + 'WideLate',
    ]),
  )
})
