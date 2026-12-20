import { readManifest, onlineScope } from '../src/assets.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compilePack, parsePack, packScope, sharedArt } from '../src/packs.ts'
import { clipFrame } from '../src/atlas.ts'
import { styles } from '../src/styles.ts'
import { Match } from '../src/combat.ts'
import { Selection, roster } from '../src/roster.ts'
import { defaults, input, moves } from '../src/content.ts'

const raw = () => JSON.parse(readFileSync('content/liga/game.json', 'utf8'))
test('packs reject unsafe markup, file paths, unsupported mechanics and broken references', () => {
  const changes = [
    (g) => (g.gameId = 'current'),
    (g) => (g.fighters[0].id = 'constructor'),
    (g) => (g.fighters[0].name = '"><img>'),
    (g) => (g.title = '</script>'),
    (g) => (g.fighters[0].art.atlas = '../outside.webp'),
    (g) => (g.fighters[0].art.portrait = 'https://example.org/a.png'),
    (g) => (g.fighters[0].art.projectile = 'bad\\file.webp'),
    (g) => (g.fighters[0].id = g.fighters[1].id),
    (g) => (g.fighters[0].ability = 'none'),
    (g) => (g.fighters[0].attacks.power = 999),
    (g) => (g.fighters[0].rivals.missing = ['a', 'b']),
    (g) => (g.fighters[0].layout = 'constructor'),
    (g) => (g.fighters[0].taunts = []),
    (g) => (g.fighters[0].effects[0].action = 'eval'),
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
test('new identities never mutate the original fighters or inherit their dialogue', () => {
  const game = parsePack(raw())
  const { fighters, sources } = compilePack(game)
  assert.equal(fighters.length, 20)
  assert.equal(new Set(fighters.map((f) => f.ability)).size, 10)
  for (const f of fighters) {
    assert.ok(!roster.some((r) => r.id === f.id))
    assert.ok(f.colors.every((k) => sources[k]))
    assert.ok(sources[f.portrait])
    assert.equal(f.style.kind, styles[roster.find((r) => r.ability === f.ability).id].kind)
  }
  const match = new Match('training', defaults(), fighters.slice(0, 2))
  match.step([input([], ['taunt']), input()])
  assert.match(match.players[0].speech, /Tuerca/)
  assert.equal(roster[0].name, 'Churumbel')
  assert.notEqual(fighters[0].moves.super.name, roster[0].moves.super.name)
  assert.notEqual(packScope(game), packScope({ ...game, contentVersion: 2 }))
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
      for (const dir of ['left', 'right', 'up', 'down']) {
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
