import { join, relative, isAbsolute } from 'node:path'
import { realpathSync, statSync, readFileSync } from 'node:fs'
import { parsePack, compilePack } from '../src/packs.ts'

export function packFiles(directory) {
  const root = realpathSync(directory)
  function file(path) {
    const full = realpathSync(join(root, path))
    const rel = relative(root, full)
    if (rel.startsWith('..') || isAbsolute(rel) || !statSync(full).isFile())
      throw Error('Invalid pack file ' + path)
    if (statSync(full).size > (path === 'game.json' ? 512000 : 8 * 1024 * 1024))
      throw Error('File too large ' + path)
    return full
  }

  const game = parsePack(JSON.parse(readFileSync(file('game.json'), 'utf8')))
  const { fighters, sources } = compilePack(game)
  return { game, fighters, sources, paths: new Set(Object.values(sources)), file }
}
