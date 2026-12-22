import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { assetFiles } from '../scripts/asset-files.mjs'

test('built-in resources keep their names and cache order across folders', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'game-assets-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fighter = join('fighters', 'bot')
  mkdirSync(join(root, fighter), { recursive: true })
  mkdirSync(join(root, 'ui'))
  writeFileSync(join(root, fighter, 'robot.webp'), '')
  writeFileSync(join(root, 'ui', 'cover.webp'), '')
  writeFileSync(join(root, 'ui', 'cover.wav'), '')

  assert.deepEqual([...assetFiles(root, '.webp')], [
    ['cover.webp', join('ui', 'cover.webp')],
    ['robot.webp', join(fighter, 'robot.webp')],
  ])
  writeFileSync(join(root, fighter, 'cover.webp'), '')
  assert.throws(() => assetFiles(root, '.webp'), /Duplicate asset: .*cover\.webp and .*cover\.webp/)
})
