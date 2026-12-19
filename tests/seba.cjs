const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
require('node:fs').mkdirSync('.qa', { recursive: true })

async function run() {
  const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message.slice(0, 300)))
    await p.addInitScript(() => {
      const write = CanvasRenderingContext2D.prototype.fillText
      window.labels = new Set()
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        window.labels.add(text)
        return write.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(process.cwd() + '/PacoPepeFights.html').href)
    const key = (k) => p.keyboard.press(k)
    const shot = (name) => p.screenshot({ path: '.qa/seba-' + name + '.png' })
    const label = (text) => p.waitForFunction((t) => window.labels.has(t), text, { timeout: 4000 })
    await p.getByRole('button', { name: 'Jugar' }).click()
    await p.getByRole('button', { name: 'Entrenamiento' }).click()
    const slot = Number(await p.getByRole('button', { name: 'Seba' }).getAttribute('data-slot'))
    assert.ok(slot > 0)
    for (let i = 0; i < slot; i++) {
      await key('d')
      await key('c')
    }
    await p.waitForTimeout(300)
    assert.match(await p.locator('.preview.blue .sprite').getAttribute('style'), /sebaJade/)
    await shot('duel')
    await key('c')
    await key('Enter')
    await key('Enter')
    await p.waitForTimeout(260)
    await shot('vs')
    await key('Enter')
    await key('q')
    await label('Pilar, ¿me subes el 4,9 al cinco?')
    await p.waitForTimeout(180)
    await shot('phone')
    await p.waitForTimeout(1950)
    await key('r')
    await label('¡TE PAGO EN KANJIS!')
    await p.waitForTimeout(390)
    await shot('coin')
    await p.waitForTimeout(900)
    await p.keyboard.down('d')
    await key('r')
    await label('¡EL ÚLTIMO TREN A AKIHABARA!')
    await p.keyboard.up('d')
    await p.waitForTimeout(290)
    await shot('suitcase')
    await p.waitForTimeout(800)
    await key('t')
    await label('2 GOLPES')
    await shot('super')
    await label('5 GOLPES')
    await label('¡A LA LUNA!')
    await shot('finish')
    await key('Escape')
    await p.getByRole('button', { name: 'Cómo jugar' }).click()
    assert.match(await p.locator('.guide').innerText(), /invierte en el S&P 500/)
    assert.deepEqual(errors, [])
    console.log('Seba browser checks passed')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
