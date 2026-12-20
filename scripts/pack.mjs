// Check all referenced images and the playable frames before publication.
import { createRequire } from 'node:module'
import { packFiles } from './pack-files.mjs'
import { tile } from '../src/sprites.ts'
const sharp = createRequire(import.meta.url)('sharp')
const { game, fighters, sources, paths, file } = packFiles(process.argv[2] ?? 'content/liga')
for (const path of paths) {
  const filename = file(path)
  const image = sharp(filename, { limitInputPixels: 18000000 })
  const meta = await image.metadata()
  if (!path.endsWith('.' + meta.format) || (meta.pages ?? 1) !== 1) throw Error('Invalid format ' + path)
  const owners = fighters.filter((f) => f.colors.some((k) => sources[k] === path))
  const { data, info } = await image
    .ensureAlpha()
    .extractChannel('alpha')
    .raw()
    .toBuffer({ resolveWithObject: true })
  for (const f of owners) {
    if (info.width !== tile * 3 || info.height !== tile * f.rows)
      throw Error('Invalid atlas size ' + path)
    const cells = new Set(Object.values(f.sprites.clips).flatMap((c) => c.frames))
    for (const n of cells) {
      let visible = 0
      const start = Math.floor(n / 3) * tile * info.width + (n % 3) * tile
      for (let y = 0; y < tile; y++) {
        const row = start + y * info.width
        for (let x = 0; x < tile; x++) if (data[row + x] > 64) visible++
      }
      if (visible < 32 || visible === tile * tile)
        throw Error('Empty or opaque frame ' + n + ' in ' + path)
    }
  }
}
console.log(
  game.gameId,
  fighters.length,
  'fighters,',
  game.stages.length,
  'stages,',
  paths.size,
  'assets OK',
)
