import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, checkPack, previewPack, samplePack } from '../sdk/index.ts'
import { compilePack } from '../src/packs/packs.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input, rules } from '../src/core/content.ts'
import { encode, Rollback } from '../src/online/rollback.ts'
import { mechanics, templates, type UltimateKind } from '../src/ultimates/catalog.ts'

function gameFor(kind: UltimateKind) {
  const pack = samplePack()
  pack.fighters = pack.fighters.slice(0, 2)
  for (const f of pack.fighters) delete f.dialogue.rivals
  pack.fighters[0].combat.ultimate = kind
  return pack
}
function duel(kind: UltimateKind, gap = 61) {
  const m = new Match('versus', defaults(), compilePack(checkPack(gameFor(kind))).fighters)
  m.phase = 'playing'
  const [a, b] = m.players
  a.x = 80
  b.x = a.x + gap
  a.energy = b.energy = rules.maxEnergy
  return m
}
const launch = input([], ['super'])
const idle = input()
test('the public catalog, SDK, presets and demo scenes agree', () => {
  const options = catalog()
  assert.deepEqual(options.ultimates, Object.keys(mechanics))
  assert.deepEqual(options.presentation.templates, Object.keys(templates))
  const pack = samplePack()
  const actors = previewPack(pack).fighters
  assert.equal(new Set(actors.map((f) => f.ultimate.template)).size, 20)
  for (const actor of actors) {
    const { frames, start, active } = actor.moves.ultimate
    assert.ok(new Set(frames.slice(start, start + active)).size > 1)
    for (const tick of actor.ultimate.beats) assert.equal(frames[tick], frames[start])
    for (const cue of actor.ultimate.timeline) {
      assert.ok(options.presentation.events.includes(cue.on))
      assert.ok(cue.effects.every((fx) => options.presentation.effects.includes(fx)))
    }
  }
})
test('classic scenes change the poses but keep the same contacts and recovery on both balances', () => {
  for (const kind of ['rush', 'wave', 'barrage'] as const) {
    const pack = gameFor(kind)
    pack.balanceVersion = 1
    delete pack.fighters[0].presentation
    const { frames, start, active } = previewPack(pack).fighters[0].moves.ultimate
    assert.equal(new Set(frames.slice(start, start + active)).size, 1)
    for (const gap of [61, 490]) {
      const classic = new Match('versus', defaults(), compilePack(checkPack(pack)).fighters)
      classic.phase = 'playing'
      const animated = duel(kind, gap)
      for (const player of classic.players) {
        player.x = animated.players[player.id].x
        player.energy = rules.maxEnergy
      }
      for (let t = 0; t < 220; t++) {
        const command = t === 0 ? launch : idle
        classic.step([command, idle])
        animated.step([command, idle])
        assert.deepEqual(animated.events, classic.events)
        assert.deepEqual(animated.players[0].action, classic.players[0].action)
        assert.deepEqual(animated.players[0].hitbox, classic.players[0].hitbox)
        assert.equal(animated.players[1].hp, classic.players[1].hp)
      }
    }
  }
})

test('balance 3 keeps the six unchanged moves and the published balance 2 timings', () => {
  const legacy = {
    beam: [18, 36, 38, 250, 32, 136],
    orbital: [21, 36, 41, 298, 71, 147],
    execution: [12, 5, 45, 52, 340, 340],
    transformation: [12, 48, 33, 132, 57, 158],
    counter: [5, 24, 36, 165, 328, 328],
    environment: [16, 32, 34, 225, 287, 287],
  }
  for (const kind of catalog().ultimates) {
    const pack = gameFor(kind)
    pack.balanceVersion = 2
    const before = compilePack(checkPack(pack)).fighters[0].moves.super
    pack.balanceVersion = 3
    const after = compilePack(checkPack(pack)).fighters[0].moves.super
    if (!(kind in legacy)) {
      assert.deepEqual(after, before, kind)
      continue
    }
    const { start, active, recovery, reach, power, finisher } = before
    assert.deepEqual(
      [start, active, recovery, reach, power, finisher],
      legacy[kind as keyof typeof legacy],
    )
    assert.notDeepEqual(after, before)
    assert.equal(after.active / after.beat!, active / before.beat!)
    const actor = previewPack(pack).fighters[0]
    assert.equal(actor.moves.ultimate.start, after.start)
    assert.equal(actor.ultimate.reach, after.reach)
  }
})

test('the longer execution still loses to a jump and misses beyond close range', () => {
  for (const [gap, jump, damage] of [
    [92, false, 305],
    [92, true, 0],
    [125, false, 0],
  ] as const) {
    const m = duel('execution', gap)
    for (let t = 0; t < 140; t++)
      m.step([t === 0 ? launch : idle, jump && t === 0 ? input([], ['up']) : idle])
    assert.equal(rules.life - m.players[1].hp, damage)
  }
})

test('closed scenes, version gating and portable graphics', () => {
  const pack = gameFor('beam')
  pack.balanceVersion = 1
  assert.throws(() => checkPack(pack), /balanceVersion/)
  pack.balanceVersion = 2
  const scene = pack.fighters[0].presentation!.ultimate
  scene.assets = { background: 'yard.webp', prop: 'taxi.webp' }
  const {
    fighters: [actor],
    sources,
  } = compilePack(checkPack(pack))
  assert.equal(sources[actor.ultimate.background!], 'yard.webp')
  assert.equal(sources[actor.ultimate.prop!], 'taxi.webp')
  for (const invalid of [
    { template: 'notRegistered' },
    { damage: 100 },
    { assets: { prop: '../external.webp' } },
    { timeline: [{ on: 'hit', effects: ['eval'] }] },
    { timeline: [{ on: 'hit', effects: ['zoom'] }] },
    { timeline: [{ on: 'hit', effects: ['sparks', 'sparks'] }] },
    {
      timeline: [
        { on: 'hit', effects: ['sparks'] },
        { on: 'hit', effects: ['shield'] },
      ],
    },
  ]) {
    const copy = structuredClone(pack)
    Object.assign(copy.fighters[0].presentation!.ultimate, invalid)
    assert.throws(() => checkPack(copy), /presentation/)
  }
  const before = compilePack(pack).fighters[0].moves
  delete pack.fighters[0].presentation
  assert.deepEqual(compilePack(pack).fighters[0].moves, before)
})
test('each preset lands its final beat once, can miss and stays inside the solo damage budget', () => {
  for (const kind of catalog().ultimates) {
    for (const miss of [false, true]) {
      const m = duel(kind, miss ? 490 : 61)
      const [a, b] = m.players
      let hits = 0,
        climax = 0
      for (let f = 0; f < 220; f++) {
        const bait = !miss && kind === 'counter' && a.action?.age === 6 && !m.freeze
        m.step([f === 0 ? launch : idle, bait ? input([], ['jab']) : idle])
        hits += m.events.filter((e) => e.kind === 'hit' && e.player === 1).length
        climax += m.events.filter((e) => e.kind === 'climax').length
      }
      assert.equal(hits, miss ? 0 : a.moves.super.active / a.moves.super.beat!, kind)
      assert.equal(climax, miss ? 0 : 1, kind)
      const damage = rules.life - b.hp
      assert.ok(miss ? damage === 0 : damage >= 280 && damage <= 350, kind + ' ' + damage)
      assert.equal(a.hp, rules.life, kind)
      assert.equal(m.finale, undefined, kind)
    }
  }
})
test('high, low, grab, counter and marked zones have different escape conditions', () => {
  for (const [kind, down, hit] of [
    ['environment', true, false],
    ['environment', false, true],
    ['meteor', false, false],
    ['meteor', true, true],
    ['execution', true, true],
    ['counter', false, false],
    ['beam', false, false],
  ] as const) {
    const m = duel(kind, 55)
    for (let t = 0; t < 120; t++) {
      m.step([t === 0 ? launch : idle, input(down ? ['right', 'down'] : ['right'])])
      if (!hit) assert.equal(m.finale, undefined)
    }
    assert.equal(m.players[1].hp < rules.life, hit, kind + ' ' + down)
  }
  for (const kind of ['orbital', 'summon'] as const) {
    const m = duel(kind, 105)
    m.step([launch, idle])
    const locked = m.players[0].action!.targetX
    m.players[1].x += 120
    for (let n = 0; n < 115; n++) m.step([idle, idle])
    assert.equal(locked, 185)
    assert.equal(m.players[1].hp, rules.life)
  }
})
test('correcting late defenses, interrupts and counter triggers never duplicates confirmed effects', () => {
  for (const kind of ['beam', 'counter', 'orbital', 'execution'] as const) {
    const offline = duel(kind),
      net = new Rollback(duel(kind), 0)
    const expected = [],
      actual = [],
      packets = []
    for (let f = 0; f < 195; f++) {
      const local = f === 0 ? launch : idle
      const remote =
        (kind === 'counter' && f === 48) || (kind === 'execution' && f === 0)
          ? input([], ['jab'])
          : kind === 'beam' && f >= 55
            ? input(['right'])
            : idle
      offline.step([local, remote])
      expected.push(...offline.events)
      packets.push(encode(remote))
      assert.ok(net.advance(encode(local)))
      if (f >= 7) assert.ok(net.receive(f - 7, packets[f - 7]))
      actual.push(...net.drain())
    }
    while (net.received < packets.length) assert.ok(net.receive(net.received, packets[net.received]))
    actual.push(...net.drain())
    assert.deepEqual(actual, expected, kind)
    assert.deepEqual(net.match, offline, kind)
    if (kind === 'beam') assert.ok(actual.some((e) => e.kind === 'block'))
    if (kind === 'counter') assert.equal(actual.filter((e) => e.kind === 'climax').length, 1)
    if (kind === 'execution') assert.ok(actual.some((e) => e.interrupted))
  }
})
