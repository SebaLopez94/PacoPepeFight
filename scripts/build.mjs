// Each module keeps its own scope. An import map also works directly from file://.
import { stripTypeScriptTypes } from 'node:module'
import { sharedArt } from '../src/packs.ts'
import schema from '../contracts/game.schema.json' with { type: 'json' }
import { packFiles } from './pack-files.mjs'
import { mkdirSync, copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
const inline = (mime, data) => 'data:' + mime + ';base64,' + Buffer.from(data).toString('base64')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const folder = process.argv[2]
const files = folder ? await packFiles(folder) : undefined
const pack = files?.game.gameId === 'paco' ? undefined : files?.game
function modules(classic) {
  const imports = {}
  for (const name of readdirSync('src').filter((n) => n.endsWith('.ts'))) {
    const source = readFileSync('src/' + name, 'utf8')
      .replaceAll("from './", "from 'game/")
      .replace(
        /import (\w+) from '\.\.\/([^']+\.json)' with \{ type: 'json' \}/g,
        (_, binding, path) => {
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
const assets = {},
  remote = {}
mkdirSync('dist/play/shared', { recursive: true })
for (const name of readdirSync('assets').filter((n) => n.endsWith('.webp'))) {
  const id = name.split('.')[0]
  if (shared.has(id)) {
    copyFileSync('assets/' + name, 'dist/play/shared/' + name)
    remote[id] = '/play/shared/' + name
  }
  if (!bundled || bundled.has(id)) assets[id] = inline('image/webp', readFileSync('assets/' + name))
}
if (pack)
  for (const [path, bytes] of files.assets) {
    assets[path] = inline(path.endsWith('.png') ? 'image/png' : 'image/webp', bytes)
  }
// Store only the signed PCM payload. Playback needs no network or async codec startup.
const samples = {}
for (const name of readdirSync('assets/audio').filter((n) => n.endsWith('.wav'))) {
  const wav = readFileSync('assets/audio/' + name)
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
function render(images, mode, manifest) {
  const json = (data) => JSON.stringify(data).replaceAll('<', '\\u003c')
  return readFileSync('src/template.html', 'utf8')
    .replace('/* VERSION */', version)
    .replace('/* AUDIO */', () => json(samples))
    .replace('/* CREDITS */', () => readFileSync('assets/audio/CREDITS.md', 'utf8'))
    .replace('/* STYLE */', () => readFileSync('src/game.css', 'utf8'))
    .replace('/* IMPORTS */', () => json({ imports: modules(mode === 'embedded' && !manifest) }))
    .replace('/* MODE */', mode)
    .replace('/* PACK */', () => (manifest ? json(manifest) : ''))
    .replace('/* ART */', () => json(images))
}
const html = render(assets, 'embedded', pack)
const output = pack ? 'PacoPepeFights-' + pack.gameId + '.html' : 'PacoPepeFights.html'
writeFileSync(output, html)
if (!pack) {
  writeFileSync('dist/index.html', html)
  writeFileSync('dist/play/index.html', render(remote, 'remote'))
}
console.log(output, Math.round(html.length / 1024), 'KB')
