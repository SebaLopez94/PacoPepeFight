import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atmosphere } from '../src/render/effects/trip.ts'
import { compilePack, parsePack } from '../src/packs/packs.ts'
import { Match } from '../src/combat/combat.ts'
import { defaults, input } from '../src/core/content.ts'
import { roster } from '../src/ui/roster.ts'
import type { Profile } from '../src/core/content.ts'

// Records the colors of the shared screen effect. A canvas made on the side is only
// needed by the psychedelic tunnel and the bending screen.
function screen(fighter: Profile, rival: Profile, scene: 'super' | 'cloud' | 'haze') {
  const fills: string[] = []
  let layers = 0
  const pen = (): any =>
    new Proxy({} as any, {
      get: (o, key) => {
        if (key === 'canvas') return { width: 1280, height: 720 }
        if (key === 'createImageData')
          return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
        return o[key] ?? (() => {})
      },
      set: (o, key, value) => {
        if (key === 'fillStyle') fills.push(value)
        o[key] = value
        return true
      },
    })
  const before = (globalThis as any).document
  ;(globalThis as any).document = {
    createElement: () => {
      layers++
      return { getContext: pen }
    },
  }
  try {
    const m = new Match('versus', defaults(), [fighter, rival])
    m.phase = 'playing'
    const [p, t] = m.players
    if (scene === 'super') {
      p.energy = 100
      for (let i = 0; i < 90 && p.action?.key !== 'super'; i++) m.step([input(['super'], ['super']), input()])
      assert.equal(p.action?.key, 'super')
      p.action!.age = p.moves.super.start + 10
    }
    if (scene === 'cloud') p.cloud = { x: 320, life: 100 }
    if (scene === 'haze') t.condition = { kind: 'haze', left: 100, life: 210, level: 1 }
    atmosphere(pen(), m, 1, true)
  } finally {
    ;(globalThis as any).document = before
  }
  return { fills, layers }
}
test('A custom fighter shares the resting kit without the psychedelic jokes of Coca', () => {
  const liga = compilePack(parsePack(JSON.parse(readFileSync('content/liga/game.json', 'utf8')))).fighters
  const resting = liga.find((f) => f.ability === 'afk')!
  const coca = roster.find((f) => f.id === 'coca')!
  for (const scene of ['super', 'haze'] as const)
    assert.deepEqual(screen(resting, liga[0], scene), { fills: [], layers: 0 })
  const { fills } = screen(resting, liga[0], 'cloud')
  assert.ok(fills.includes(resting.sprites!.accent))
  assert.ok(!fills.includes('#40d789') && !fills.includes('#91fa56'))
  // The original keeps every effect.
  assert.ok(screen(coca, roster[0], 'haze').fills.includes('#af24e3'))
  assert.ok(screen(coca, roster[0], 'super').layers > 0)
  assert.ok(screen(coca, roster[0], 'cloud').fills.includes('#40d789'))
})
