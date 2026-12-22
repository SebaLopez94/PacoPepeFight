import test from 'node:test'
import assert from 'node:assert/strict'
import { TouchCamera } from '../src/render/presentation.ts'
import { viewport } from '../src/ui/viewport.ts'

test('landscape uses the full height and portrait menus use the narrow stage', () => {
  for (const [w, h] of [
    [568, 320],
    [667, 320],
    [844, 390],
    [915, 412],
  ]) {
    const landscape = viewport(w, h, true, 'fight')!
    assert.ok(Math.abs(landscape.scale * 720 - h) < 1)
    assert.equal(landscape.top, 0)
    assert.ok(landscape.wing > 0)
    assert.equal(viewport(h, w, true, 'pause')!.menu, true)
    assert.equal(viewport(h, w, true, 'fight')!.scale, h / 1280)
  }
  assert.equal(viewport(1280, 720, false, 'fight')!.wing, 0)
})

test('both fighters remain between the pads at either wall and after sudden position changes', () => {
  const camera = new TouchCamera()
  for (const [width, half] of [
    [750, 224],
    [780, 260],
    [642, 186],
    [642, 151],
  ]) {
    for (const [a, b] of [
      [35, 95],
      [605, 550],
      [35, 605],
      [440, 395],
      [240, 400],
    ]) {
      for (let frame = 0; frame < 30; frame++) {
        const { zoom, shift } = camera.frame(a, b, half, width, 16, false)
        for (const x of [a, b]) assert.ok(Math.abs((x - 320) * zoom + shift) + 40 * zoom <= half)
        assert.ok(640 * Math.max(1, zoom) >= width / 2 + Math.abs(shift))
      }
    }
  }
})

test('a centered duel fills the stage without extra zoom in reduced motion mode', () => {
  const camera = new TouchCamera()
  assert.deepEqual(camera.frame(220, 420, 220, 750, 16, true), { zoom: 1, shift: 0 })
  const { zoom, shift } = camera.frame(220, 420, 220, 750, 16, false)
  assert.equal(shift, 0)
  assert.ok(zoom > 1 && zoom < 1.07)
})
