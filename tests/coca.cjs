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
    const shot = (name) => p.screenshot({ path: '.qa/coca-' + name + '.png' })
    const label = (text) => p.waitForFunction((t) => window.labels.has(t), text, { timeout: 4000 })
    await p.getByRole('button', { name: 'Jugar' }).click()
    await p.getByRole('button', { name: 'Entrenamiento' }).click()
    const slot = Number(await p.getByRole('button', { name: 'Coca' }).getAttribute('data-slot'))
    assert.ok(slot > 0)
    for (let i = 0; i < slot; i++) {
      await key('d')
      await key('c')
    }
    await p.waitForTimeout(300)
    assert.match(await p.locator('.preview.blue .sprite').getAttribute('style'), /cocaCoral/)
    await shot('duel')
    await key('c')
    await key('Enter')
    await key('Enter')
    await p.waitForTimeout(260)
    await shot('vs')
    await key('Enter')
    await label('AFK · AL 100 %')
    await shot('chair')
    await key('r')
    await label('¡ES ORÉGANO, AGENTE!')
    await p.waitForTimeout(330)
    await shot('smoke')
    await p.waitForTimeout(900)
    await p.keyboard.down('d')
    await key('r')
    await label('¡LA NEVERA, QUE SUBE LA MAREA!')
    await p.keyboard.up('d')
    await p.waitForTimeout(240)
    await shot('cooler')
    await p.waitForTimeout(900)
    await key('t')
    await label('¡MARÍA, LLÉVAME A MARTE!')
    await label('2 GOLPES')
    await shot('trip')
    assert.deepEqual(errors, [])
    console.log('Coca browser checks passed')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

