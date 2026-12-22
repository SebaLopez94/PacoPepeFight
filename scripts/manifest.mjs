import { readFileSync, realpathSync, statSync } from 'node:fs'
import limits from '../contracts/limits.json' with { type: 'json' }
import { parsePack } from '../src/packs/pack-schema.ts'

// Only the checked-in manifest can request the native renderer.
export function readGameFile(path) {
  const file = realpathSync(path)
  const builtin = file === realpathSync(new URL('../content/paco/game.json', import.meta.url))
  if (statSync(file).size > limits.manifestBytes) throw Error('File too large ' + path)
  return parsePack(JSON.parse(readFileSync(file, 'utf8')), builtin ? 'builtin' : 'portable')
}

// Keep short frame sequences readable without changing strings in dialogue.
export function formatManifest(game) {
  return (
    JSON.stringify(game, null, 2).replace(
      /^(\s*)"frames": \[([\d,\s]+)\]/gm,
      (_, indent, numbers) => indent + '"frames": [' + numbers.trim().split(/,\s*/).join(', ') + ']',
    ) + '\n'
  )
}
