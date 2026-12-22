import limits from '../contracts/limits.json' with { type: 'json' }
import { createRequire } from 'node:module'
import { tile, atlasColumns } from '../src/animation/sprites.ts'
import { join, relative, isAbsolute } from 'node:path'
import { realpathSync, statSync, readFileSync } from 'node:fs'
import { compilePack } from '../src/packs/packs.ts'
import { readGameFile } from './manifest.mjs'
import { assetFiles } from './asset-files.mjs'

export async function packFiles(directory) {
  const root = realpathSync(directory)
  function file(base, path) {
    const full = realpathSync(join(base, path))
    const rel = relative(base, full)
    if (rel.startsWith('..') || isAbsolute(rel) || !statSync(full).isFile())
      throw Error('Invalid pack file ' + path)
    return full
  }

  const game = readGameFile(file(root, 'game.json'))
  const artwork = game.gameId === 'paco' ? realpathSync(new URL('../assets/', import.meta.url)) : root
  const builtin = game.gameId === 'paco' ? assetFiles(artwork, '.webp') : undefined
  const { fighters, sources } = compilePack(game)
  const paths = new Set(Object.values(sources))
  const assets = new Map()
  const sharp = createRequire(import.meta.url)('sharp')
  const sheets = new Set(fighters.flatMap((f) => f.colors))
  const preloaded = new Set(
    Object.entries(sources)
      .filter(([key]) => !sheets.has(key))
      .map(([, path]) => path),
  )
  let preloadPixels = 0
  let total = 0
  for (const path of paths) {
    const resource = builtin ? builtin.get(path) : path
    if (!resource) throw Error('Missing built-in artwork ' + path)
    const filename = file(artwork, resource)
    const size = statSync(filename).size
    if (size > limits.imageBytes) throw Error('File too large ' + path)
    total += size
    if (total > limits.packBytes) throw Error('Game graphics exceed the size budget')
    const bytes = readFileSync(filename)
    assets.set(path, bytes)
    const image = sharp(bytes, { limitInputPixels: limits.imagePixels, failOn: 'warning' })
    const meta = await image.metadata()
    if (!path.endsWith('.' + meta.format) || (meta.pages ?? 1) !== 1)
      throw Error('Invalid format ' + path)
    if (meta.orientation && meta.orientation !== 1) throw Error('Normalize image orientation ' + path)
    if (preloaded.has(path)) {
      preloadPixels += meta.width * meta.height
      if (preloadPixels > limits.preloadPixels) throw Error('Preloaded images exceed the pixel budget')
    }
    const owners = fighters.filter((f) => f.colors.some((k) => sources[k] === path))
    const { data, info } = await image
      .ensureAlpha()
      .extractChannel('alpha')
      .raw()
      .toBuffer({ resolveWithObject: true })
    for (const f of owners) {
      if (info.width !== tile * atlasColumns || info.height !== tile * f.rows)
        throw Error('Invalid atlas size ' + path)
      if (!f.sprites) continue // tests/atlas.cjs covers the native animation sheets.
      const cells = new Set(Object.values(f.sprites.clips).flatMap((c) => c.frames))
      for (const n of cells) {
        let visible = 0
        const start = Math.floor(n / atlasColumns) * tile * info.width + (n % atlasColumns) * tile
        for (let y = 0; y < tile; y++) {
          const row = start + y * info.width
          for (let x = 0; x < tile; x++) if (data[row + x] > 64) visible++
        }
        if (visible < 32 || visible === tile * tile)
          throw Error('Empty or opaque frame ' + n + ' in ' + path)
      }
    }
  }

  return { game, assets }
}
