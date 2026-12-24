import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, checkPack, previewPack, samplePack } from '../sdk/index.ts'
import { compilePack } from '../src/packs/packs.ts'
import { cameraZoom, drawObjects, transformActor, stageMoment } from '../src/ultimates/choreography.ts'
import { UltimateDirector } from '../src/ultimates/director.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, rules } from '../src/core/content.ts'

function example() {
  const pack = samplePack()
  pack.fighters = [pack.fighters.find((f) => f.id === 'bot-14')!, pack.fighters[0]]
  for (const f of pack.fighters) delete f.dialogue.rivals
  return pack
}
test('portable objects resolve per fighter without mutating editor or SDK data', () => {
  const pack = example()
  const source = pack.fighters[0].presentation!.ultimate
  pack.fighters[1].presentation = structuredClone(pack.fighters[0].presentation)
  pack.fighters[1].presentation!.ultimate.assets!.objects!.ball = 'other.webp'
  const before = structuredClone(pack)
  const { fighters, sources } = compilePack(checkPack(pack))
  for (const [i, p] of fighters.entries()) {
    const step = p.ultimate.choreography!.charge![0]
    assert.ok(step.action === 'attach')
    assert.equal(sources[step.asset], i ? 'other.webp' : 'snowball.webp')
  }
  const info = previewPack(pack).fighters[0].ultimate
  assert.deepEqual(info.choreography, source.choreography)
  assert.deepEqual(info.assets, source.assets)
  info.choreography!.attack!.length = 0
  assert.deepEqual(pack, before)
  const choices = catalog().presentation.choreography
  for (const [name, steps] of Object.entries(source.choreography!)) {
    assert.ok(choices.phases.includes(name))
    for (const s of steps) assert.ok(choices.actions.includes(s.action))
  }
})

test('camera, object references, budgets and behavior are closed to untrusted input', () => {
  const spawn = { action: 'spawn', asset: 'snow', duration: 16 }
  const rain = { ...spawn, action: 'rain', count: 16 }
  const camera = { action: 'camera', duration: 25, zoom: 115 }
  for (const choreography of [
    {},
    { unknown: [spawn] },
    { attack: [{ ...spawn, action: 'script' }] },
    { hit: [{ ...spawn, damage: 100 }] },
    { charge: [{ ...spawn, asset: 'undefined' }] },
    { charge: [{ ...spawn, size: 1000 }] },
    { charge: [{ ...spawn, move: { x: 1, y: 3, velocity: 8 } }] },
    { hit: [{ ...spawn, at: 16 }] },
    { attack: [camera] },
    { finale: [camera, camera] },
    { finale: [{ ...camera, zoom: 126 }] },
    { finale: [{ ...camera, asset: 'snow' }] },
    { attack: [{ ...rain, count: 17 }] },
    { attack: [rain, rain, spawn] },
    { hit: [{ ...spawn, action: 'transform' }] },
    { attack: Array(9).fill(spawn) },
  ]) {
    const pack = example()
    Object.assign(pack.fighters[0].presentation!.ultimate, {
      assets: { objects: { snow: 'snow.webp' } },
      choreography,
    })
    assert.throws(() => checkPack(pack), /choreography/)
  }
  const pack = example()
  pack.fighters[0].presentation!.ultimate.assets!.objects!.snow = '../snow.webp'
  assert.throws(() => checkPack(pack), /objects.snow/)
})

function recorder() {
  const calls: unknown[][] = []
  const c = new Proxy(
    { globalAlpha: 1 },
    {
      get(target, key) {
        return (
          Reflect.get(target, key) ??
          ((...args: unknown[]) => {
            calls.push([key, ...args])
          })
        )
      },
    },
  ) as unknown as CanvasRenderingContext2D
  return { c, calls }
}
const space = { x: 320, y: 180, face: -1, casterX: 190, casterY: 165, rivalX: 430, rivalY: 175 }
const img = { naturalWidth: 80, naturalHeight: 40 } as HTMLImageElement

test('objects follow the rival, mirror, interpolate, expire and seek deterministically', () => {
  const { c, calls } = recorder()
  const sample = (t: number) =>
    drawObjects(
      c,
      { ball: img },
      [
        {
          action: 'attach',
          target: 'rival',
          asset: 'ball',
          size: 80,
          at: 5,
          duration: 11,
          move: { x: 60, y: 40, arc: 45 },
          rotate: 180,
          scale: 150,
        },
      ],
      t,
      space,
      'front',
      false,
    )
  sample(4)
  sample(16)
  assert.equal(calls.length, 0)
  sample(10)
  assert.deepEqual(calls.slice(1, 6), [
    ['translate', 430, 175],
    ['scale', -1, 1],
    ['save'],
    ['translate', 30, -25],
    ['rotate', Math.PI / 2],
  ])
  assert.deepEqual(calls[6], ['drawImage', img, -50, -25, 100, 50])
  const first = calls.splice(0)
  sample(14)
  calls.length = 0
  sample(10)
  assert.deepEqual(calls, first)
  const actions = example().fighters[0].presentation!.ultimate.choreography!.finale
  assert.equal(transformActor(c, { skier: img }, actions, 4, 0, 0, 1, 100, false), true)
  assert.equal(transformActor(c, {}, actions, 4, 0, 0, 1, 100, false), false)
  calls.length = 0
  assert.equal(cameraZoom(c, actions, 16, true), false)
  assert.equal(calls.length, 0)
  assert.equal(cameraZoom(c, actions, 16, false), true)
  assert.ok(calls.some(([key, x]) => key === 'scale' && Number(x) > 1))
})

test('hits, blocks and misses choose distinct tracks without changing the simulation', () => {
  for (const mode of ['hit', 'block', 'miss']) {
    const pack = example()
    const [actor, rival] = compilePack(checkPack(pack)).fighters
    delete pack.fighters[0].presentation
    const base = new Match('versus', defaults(), compilePack(pack).fighters)
    const m = new Match('versus', defaults(), [actor, rival])
    for (const game of [m, base]) {
      game.phase = 'playing'
      game.players[0].energy = rules.maxEnergy
      game.players[0].x = 110
      game.players[1].x = mode === 'miss' ? 580 : 171
    }
    const director = new UltimateDirector()
    const { c, calls } = recorder()
    const art = { 'scene:fighter_bot-14:snow': img, 'scene:fighter_bot-14:ball': img }
    let firstBurst = 0,
      miss = false
    for (let i = 0; i < 230; i++) {
      const commands = () => [
        i ? input() : input([], ['super']),
        mode === 'block' ? input(['right']) : input(),
      ]
      m.step(commands())
      base.step(commands())
      assert.deepEqual(m.events, base.events)
      assert.equal(m.players[1].hp, base.players[1].hp)
      assert.deepEqual(m.players[0].hitbox, base.players[0].hitbox)
      director.tick(m)
      if (!firstBurst) {
        calls.length = 0
        director.contacts(c, art, m, 0, false)
        firstBurst = calls.filter(([op]) => op === 'drawImage').length
      }
      if (stageMoment(m.players[0], 0)?.actions === actor.ultimate.choreography!.miss) miss = true
    }
    assert.equal(firstBurst, mode === 'hit' ? 9 : mode === 'block' ? 1 : 0, mode)
    assert.equal(miss, mode === 'miss', mode)
  }
})
