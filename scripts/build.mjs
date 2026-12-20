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
const html = readFileSync('src/template.html', 'utf8')
  .replace('/* STYLE */', () => readFileSync('src/game.css', 'utf8'))
  .replace('/* IMPORTS */', () => JSON.stringify({ imports }))
  .replace('/* ART */', () => JSON.stringify(assets))
writeFileSync('PacoPepeFights.html', html)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('PacoPepeFights.html', Math.round(html.length / 1024), 'KB')
