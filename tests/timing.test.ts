import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/combat.ts'
import { input, defaults, rules as R } from '../src/content.ts'
import { FixedClock, FrameMeter } from '../src/timing.ts'
import { Camera, Presentation } from '../src/presentation.ts'
import { Rollback, encode } from '../src/rollback.ts'

const rates = [60, 120, 144, 165]

function duel() {
  const m = new Match('versus', defaults())
  m.phase = 'playing'
  m.players[0].x = 240
  m.players[1].x = 309
  return m
}

test('Presentation rate never changes the 600 simulation steps, inputs, contacts or score', () => {
  function run(hz: number) {
    const m = duel(),
      clock = new FixedClock(),
      view = new Presentation()
    const events = []
    let steps = 0,
      last = 0
    for (let i = 1; i <= hz * 10; i++) {
      const now = (i * 1000) / hz
      const count = clock.advance(now - last)
      for (let j = 0; j < count; j++) {
        const key = steps++ % 100
        const l = input(
          key < 28 ? ['right'] : key > 82 ? ['left'] : [],
          key === 30 ? ['jab'] : key === 36 ? ['punch'] : key === 56 ? ['heavy'] : [],
        )
        m.step([l, input()])
        events.push(...m.events)
      }
      assert.ok(clock.fraction >= 0 && clock.fraction < 1)
      view.sample(m, clock.fraction, now - last, false)
      last = now
    }
    assert.equal(steps, 600)
    assert.ok(events.some((e) => e.kind === 'hit'))
    return { m, events }
  }
  const reference = run(60)
  for (const hz of rates.slice(1)) assert.deepEqual(run(hz), reference)
  const clock = new FixedClock()
  assert.equal(clock.advance(-1), 0)
  assert.equal(clock.advance(4000), 6)
})

test('Position advances on every refresh, with a fixed one-tick interpolation delay', () => {
  for (const hz of rates) {
    const m = duel(),
      clock = new FixedClock(),
      view = new Presentation()
    const p = m.players[0]
    p.previousX = p.x = 100
    for (let i = 1; i <= hz; i++) {
      const n = clock.advance(1000 / hz)
      if (n) {
        p.previousX = p.x
        p.x += 2
      }
      view.sample(m, clock.fraction, 1000 / hz, false)
      const expected = 100 + 2 * Math.max(0, (i * 60) / hz - 1)
      assert.ok(Math.abs(view.players[0].x - expected) < 1e-8)
    }
    m.freeze = 3
    view.sample(m, 0.3, 1, false)
    assert.equal(view.players[0].x, p.x)
  }
})

test('Delayed inputs repair simulation immediately, then draw the correction consistently in real time', () => {
  for (const hz of rates) {
    const net = new Rollback(duel(), 0)
    const view = new Presentation()
    for (let i = 0; i < 6; i++) net.advance(0)
    const before = net.match
    net.receive(0, encode(input(['right'])))
    const after = net.match,
      p = after.players[1]
    assert.ok(p.x > before.players[1].x)
    const actual = p.x
    view.reconcile(before, after, 0)
    view.sample(after, 1, 0, false)
    assert.equal(view.players[1].x, before.players[1].x)
    for (let i = 0; i < hz / 5; i++) view.sample(after, 1, 1000 / hz, false)
    assert.ok(Math.abs(view.players[1].x - actual) < 0.06)
    assert.equal(p.x, actual)
    view.reconcile(before, after, 0)
    view.sample(after, 0.2, 0, true)
    assert.equal(view.players[1].x, actual)
    view.reconcile(before, after, 0)
    after.round++
    view.reconcile(before, after, 0)
    assert.equal(view.players[1].dx, 0)
  }
})

test('Reusing the online effect buffer delivers corrected contacts only once', () => {
  const net = new Rollback(duel(), 0)
  const offline = duel()
  const expected = [],
    actual = [],
    packets = []
  for (let frame = 0; frame < 180; frame++) {
    const remote = frame === 5 ? input(['punch'], ['punch']) : input()
    packets.push(encode(remote))
    offline.step([input(), remote])
    expected.push(...offline.events)
    if (frame >= 6) net.receive(frame - 6, packets[frame - 6])
    assert.ok(net.advance(0))
    net.match.events = net.drain(net.match.events)
    actual.push(...net.match.events)
  }
  while (net.received < packets.length) net.receive(net.received, packets[net.received])
  actual.push(...net.drain(net.match.events))
  assert.ok(expected.some((e) => e.kind === 'hit'))
  assert.deepEqual(actual, expected)
})

test('Alternating impacts cannot whip the camera or expose the edge of the stage', () => {
  const camera = new Camera()
  for (let i = 0; i < 180; i++) {
    const last = { ...camera }
    const sign = i % 2 ? 1 : -1
    camera.follow(i % 2 ? 20 : 620, i < 60 ? 0.18 : 0, i < 60 ? sign * 7 : 0, 0)
    assert.ok(Math.abs(last.x - camera.x) <= 4.0001)
    assert.ok(Math.abs(last.zoom - camera.zoom) <= 0.01801)
    let x = 0,
      y = 0,
      z = 1
    const c = {
      translate: (u: number, v: number) => {
        x = u
        y = v
      },
      scale: (s: number) => {
        z = s
      },
    } as CanvasRenderingContext2D
    for (const fraction of [0, 0.35, 0.8, 1]) {
      camera.apply(c, fraction)
      assert.ok(x <= 0.00001 && x + R.width * z >= R.width - 0.00001)
      assert.ok(y <= 0.00001 && y + R.height * z >= R.height - 0.00001)
    }
  }
  assert.equal(camera.zoom, 0)
})

test('The meter distinguishes a missed refresh from render cost at each cadence', () => {
  const meter = new FrameMeter()
  for (const hz of rates) {
    meter.reset()
    let now = 0
    meter.sample(0, 1)
    for (let i = 1; i <= hz * 2; i++) {
      now += ((i === 20 ? 2 : 1) * 1000) / hz
      meter.sample(now, i === 20 ? 4 : 1)
    }
    assert.equal(meter.hitches, 1)
    assert.equal(meter.p95, 1)
    assert.equal(meter.fps, hz)
    assert.ok(Math.abs(meter.longest - 2000 / hz) < 0.01)
  }
})
