// Each module keeps its own scope. An import map also works directly from file://.
import { stripTypeScriptTypes } from 'node:module'
import { createHash } from 'node:crypto'
import { sharedArt } from '../src/packs/packs.ts'
import { arenas, classicRoster } from '../src/core/content.ts'
import schema from '../contracts/game.schema.json' with { type: 'json' }
import { packFiles } from './pack-files.mjs'
import { assetFiles } from './asset-files.mjs'
import { contract } from '../sdk/index.ts'
import { posix, sep } from 'node:path'
import { mkdirSync, copyFileSync, readFileSync, globSync, writeFileSync } from 'node:fs'
const inline = (mime, data) => 'data:' + mime + ';base64,' + Buffer.from(data).toString('base64')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const folder = process.argv[2]
const files = folder ? await packFiles(folder) : undefined
const pack = files?.game.gameId === 'paco' ? undefined : files?.game
function modules(classic) {
  const imports = {}
  for (const file of globSync('**/*.ts', { cwd: 'src' })) {
    const name = file.replaceAll(sep, '/')
    const dir = posix.dirname(name)
    const source = readFileSync('src/' + name, 'utf8')
      .replace(/from ['"](\.\.?\/[^'"]+\.ts)['"]/g, (_, spec) => "from 'game/" + posix.join(dir, spec) + "'")
      .replace(
        /import (\w+) from '(\.\.?\/[^']+\.json)' with \{ type: 'json' \}/g,
        (_, binding, spec) => {
          const path = posix.join('src', dir, spec)
          const value = JSON.parse(readFileSync(path, 'utf8'))
          if (!classic && path === 'content/paco/game.json') value.fighters = null
          return 'const ' + binding + '=' + JSON.stringify(value) + ';'
        },
      )
    imports['game/' + name] = inline('text/javascript', stripTypeScriptTypes(source))
  }
  return imports
}
const shared = sharedArt(schema.$defs.stage.properties.image.enum.map((image) => ({ image })))
const bundled = pack && sharedArt(pack.stages)
const graphics = new Map()
const assets = {},
  remote = {}
mkdirSync('dist/play/shared', { recursive: true })
for (const [name, path] of assetFiles('assets', '.webp')) {
  const id = name.slice(0, -5)
  if (shared.has(id)) {
    copyFileSync('assets/' + path, 'dist/play/shared/' + name)
    remote[id] = '/play/shared/' + name
  }
  if (bundled && !bundled.has(id)) continue
  const bytes = readFileSync('assets/' + path)
  assets[id] = inline('image/webp', bytes)
  if (!pack) graphics.set(id, bytes)
}
if (pack)
  for (const [path, bytes] of files.assets) {
    assets[path] = inline(path.endsWith('.png') ? 'image/png' : 'image/webp', bytes)
  }
// Store only the signed PCM payload. Playback needs no network or async codec startup.
const samples = {}
for (const [name, path] of assetFiles('assets/audio', '.wav')) {
  const wav = readFileSync('assets/audio/' + path)
  if (
    wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
    wav.readUInt32LE(16) !== 16 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 24000 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.toString('ascii', 36, 40) !== 'data' ||
    wav.readUInt32LE(40) !== wav.length - 44
  )
    throw Error('Expected mono PCM16, 24 kHz with a standard 44-byte WAV header: ' + name)
  samples[name.slice(0, -4)] = wav.toString('base64', 44)
}
const json = (data) => JSON.stringify(data).replaceAll('<', '\\u003c')
function template(mode, manifest) {
  return readFileSync('src/ui/template.html', 'utf8')
    .replace('/* VERSION */', version)
    .replace('/* AUDIO */', () => json(samples))
    .replace('/* CREDITS */', () => readFileSync('assets/audio/CREDITS.md', 'utf8'))
    .replace('/* STYLE */', () => readFileSync('src/ui/game.css', 'utf8'))
    .replace('/* IMPORTS */', () => json({ imports: modules(mode === 'embedded' && !manifest) }))
    .replace('/* MODE */', mode)
    .replace('/* PACK */', () => (manifest ? json(manifest) : ''))
}
function render(base, images) {
  return base.replace('/* ART */', () => json(images))
}

// Group the original WebPs in small cacheable downloads. The browser only
// needs the lengths, in order, to slice each Blob without re-encoding it.
function writeBundles(graphics) {
  mkdirSync('dist/art', { recursive: true })
  // Keep the menu independent of combat. An alternate palette is only
  // needed for a mirror match, so it has its own cache entry.
  const groups = new Map([
    ['cover', 'menu'],
    ['coverWide', 'menu'],
  ])
  for (const stage of arenas) {
    groups.set(stage.image, 'stages')
    groups.set(stage.image + 'Wide', 'stages')
  }
  for (const fighter of classicRoster) {
    groups.set(fighter.portrait, 'menu')
    for (const key of fighter.colors) groups.set(key, key)
    groups.set('arcade_' + fighter.rig, fighter.colors[0])
  }
  const groupOf = (id) => groups.get(id) ?? 'combat'
  const bundles = []
  let parts = [],
    size = 0
  function flush() {
    const data = Buffer.concat(parts.map(([, bytes]) => bytes))
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 20)
    const url = '/art/' + hash + '.bin'
    writeFileSync('dist' + url, data)
    bundles.push({
      url,
      group: groupOf(parts[0][0]),
      images: parts.map(([id, bytes]) => [id, bytes.length]),
    })
    parts = []
    size = 0
  }
  const sorted = [...graphics].sort(([a], [b]) => groupOf(a).localeCompare(groupOf(b)))
  for (const [id, bytes] of sorted) {
    if (size && (groupOf(parts[0][0]) !== groupOf(id) || size + bytes.length > 4 * 1024 * 1024)) flush()
    parts.push([id, bytes])
    size += bytes.length
  }
  if (size) flush()
  return bundles
}

const base = template('embedded', pack)
const html = render(base, assets)
const output = pack ? 'PacoPepeFights-' + pack.gameId + '.html' : 'PacoPepeFights.html'
writeFileSync(output, html)
if (!pack) {
  writeFileSync('dist/index.html', render(base, writeBundles(graphics)))
  writeFileSync('dist/play/index.html', render(template('remote'), remote))
  writeFileSync('dist/play/release.json', JSON.stringify(contract, null, 2) + '\n')
}
console.log(output, Math.round(html.length / 1024), 'KB')
