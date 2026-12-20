// Each module keeps its own scope. An import map also works directly from file://.
import { stripTypeScriptTypes } from 'node:module'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
const inline = (mime, data) => 'data:' + mime + ';base64,' + Buffer.from(data).toString('base64')
const imports = {}
for (const name of readdirSync('src').filter((n) => n.endsWith('.ts'))) {
  const source = readFileSync('src/' + name, 'utf8').replaceAll("from './", "from 'game/")
  imports['game/' + name] = inline('text/javascript', stripTypeScriptTypes(source))
}
const assets = {}
for (const name of readdirSync('assets').filter((n) => n.endsWith('.webp'))) {
  assets[name.split('.')[0]] = inline('image/webp', readFileSync('assets/' + name))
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
const html = readFileSync('src/template.html', 'utf8')
  .replace('/* AUDIO */', () => JSON.stringify(samples))
  .replace('/* CREDITS */', () => readFileSync('assets/audio/CREDITS.md', 'utf8'))
  .replace('/* STYLE */', () => readFileSync('src/game.css', 'utf8'))
  .replace('/* IMPORTS */', () => JSON.stringify({ imports }))
  .replace('/* ART */', () => JSON.stringify(assets))
writeFileSync('PacoPepeFights.html', html)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('PacoPepeFights.html', Math.round(html.length / 1024), 'KB')
