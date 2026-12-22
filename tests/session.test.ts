import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, input } from '../src/core/content.ts'
import { FightControls } from '../src/input/fight-controls.ts'
import { Controllers } from '../src/input/gamepads.ts'
import { Session } from '../src/online/online.ts'
import { encode, predictionLimit } from '../src/online/rollback.ts'
import { Selection } from '../src/ui/roster.ts'

test('a guest tap during a prediction stall is sent once on the next available frame', () => {
  const settings = defaults()
  const draft = new Selection()
  const session = new Session('ABCD2345', draft, 0, settings, {
    error: (reason) => assert.fail(reason),
    update() {},
    launch() {},
    results() {},
    lobby() {},
  })
  draft.lock(0)
  session.ready = true
  session.lock()
  const net = session.game!
  const controls = new FightControls()
  const pads = new Controllers()
  const read = () => controls.read(settings.keys, pads)[0]
  const sent: number[][] = []
  session.peer.input = (frame, mask) => sent.push([frame, mask])
  for (let i = 0; i < predictionLimit; i++) session.advance(i, read)

  session.advance(100, read)
  controls.press(settings.keys[0].jab)
  controls.release(settings.keys[0].jab)
  session.advance(600, read)
  assert.equal(session.waitTime(600), 500)
  assert.equal(sent.length, predictionLimit)

  assert.ok(net.receive(0, 0))
  assert.ok(net.receive(1, 0))
  session.advance(620, read)
  session.advance(640, read)
  assert.equal(session.stalled, false)
  assert.deepEqual(sent.slice(predictionLimit), [
    [predictionLimit, encode(input(['jab'], ['jab']))],
    [predictionLimit + 1, 0],
  ])
})
