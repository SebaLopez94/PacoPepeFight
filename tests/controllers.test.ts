import test from 'node:test'
import assert from 'node:assert/strict'
import { Controllers } from '../src/gamepads.ts'
import { Selection } from '../src/roster.ts'
import { Match } from '../src/combat.ts'
import { defaults, input, rules } from '../src/content.ts'

function controller(index = 0, id = 'Xbox Wireless Controller') {
  return {
    index,
    id,
    mapping: 'standard' as GamepadMappingType,
    connected: true,
    axes: [0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
  }
}
test('standard buttons, grab shortcut and coexisting keyboard input', () => {
  const pads = new Controllers()
  const device = controller()
  const expected = [
    'kick',
    'heavy',
    'jab',
    'punch',
    'taunt',
    'special',
    'jab kick',
    'super',
    '',
    'pause',
    '',
    '',
    'up',
    'down',
    'left',
    'right',
  ]
  expected.forEach((value, i) => {
    device.buttons[i].pressed = true
    const { edges } = pads.poll([device])
    assert.equal(edges.map((e) => e.command).join(' '), value)
    const frame = pads.merge(0, input(['left']))
    assert.ok(frame.held.has('left'))
    assert.equal([...frame.pressed].join(' '), value === 'pause' ? '' : value)
    assert.equal(pads.poll([device]).edges.length, 0)
    assert.equal(pads.merge(0, input()).pressed.size, 0)
    device.buttons[i].pressed = false
    pads.poll([device])
  })
})
test('Grab trigger still sends both edges while a light button is held', () => {
  const pads = new Controllers()
  const device = controller()
  device.buttons[2].pressed = true
  pads.poll([device])
  assert.deepEqual([...pads.merge(0, input()).pressed], ['jab'])
  device.buttons[6].pressed = true
  pads.poll([device])
  assert.deepEqual([...pads.merge(0, input()).pressed], ['jab', 'kick'])
  pads.poll([device])
  assert.equal(pads.merge(0, input()).pressed.size, 0)
})
test('stick diagonals, jitter hysteresis and center dead zone', () => {
  const pads = new Controllers(),
    device = controller()
  device.axes = [0.35, -0.21]
  assert.deepEqual(pads.poll([device]).edges, [])
  device.axes = [0.7, -0.8]
  assert.deepEqual(
    pads.poll([device]).edges.map((e) => e.command),
    ['right', 'up'],
  )
  pads.merge(0, input())
  device.axes = [0.49, -0.43]
  assert.deepEqual(pads.poll([device]).edges, [])
  assert.equal(pads.merge(0, input()).held.size, 2)
  device.axes = [0.1, 0.12]
  pads.poll([device])
  assert.equal(pads.merge(0, input()).held.size, 0)
})
test('button tap survives a display frame shorter than one simulation tick', () => {
  const pads = new Controllers(),
    device = controller()
  device.buttons[7].value = 0.9
  pads.poll([device])
  device.buttons[7].value = 0
  pads.poll([device])
  assert.ok(pads.merge(0, input()).pressed.has('super'))
  assert.equal(pads.merge(0, input()).held.size, 0)
})
test('sparse slots, swap, unplug and reconnect leave the other player in place', () => {
  const pads = new Controllers(),
    ps = controller(3, 'DualSense Wireless Controller'),
    xbox = controller(1)
  pads.poll([null, null, null, ps])
  pads.swap()
  pads.poll([null, xbox, null, ps])
  assert.deepEqual(pads.names(), ['Xbox', 'PlayStation'])
  assert.deepEqual(pads.poll([null, null, null, ps]).lost, [0])
  assert.deepEqual(pads.names(), [undefined, 'PlayStation'])
  pads.poll([null, xbox, null, ps])
  assert.deepEqual(pads.names(), ['Xbox', 'PlayStation'])
})
test('raw Sony HID layout reads the face buttons and directional hat', () => {
  const pads = new Controllers(),
    ps = controller(1, 'Sony 054c')
  ps.mapping = ''
  ps.axes = Array(10).fill(0)
  ps.axes[9] = -1
  ps.buttons[0].pressed = true
  pads.poll([null, ps])
  assert.deepEqual([...pads.merge(0, input()).pressed], ['jab', 'up'])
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
  s.reset('cpu')
  assert.deepEqual(s.ready, [false, true])
})
test('one-line and two-line bubbles have separate reading times and leave the HUD free', () => {
  const match = new Match('training', defaults())
  match.step([input([], ['taunt']), input([], ['taunt'])])
  for (const p of match.players) assert.equal(p.labelTime, 0)
  assert.equal(match.players[0].speechTime, Math.round(rules.hz * 2.7))
  assert.equal(match.players[1].speechTime, rules.hz * 2)
  for (let i = 0; i < rules.hz * 2; i++) match.step([input(), input()])
  assert.equal(match.players[1].speechTime, 0)
  assert.ok(match.players[0].speechTime > 0)
  for (let i = 0; i < rules.hz; i++) match.step([input(), input()])
  for (const p of match.players) assert.equal(p.speechTime, 0)
})
