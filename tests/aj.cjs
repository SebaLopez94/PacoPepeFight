const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
mkdirSync('.qa', { recursive: true })
async function run() {
  const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message.slice(0, 300)))
    await p.addInitScript(() => {
      const write = CanvasRenderingContext2D.prototype.fillText
      window.labels = []
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        window.labels.push(text)
        if (window.labels.length > 800) window.labels.splice(0, 400)
        return write.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(process.cwd() + '/PacoPepeFights.html').href)
    const key = (k) => p.keyboard.press(k)
    const shot = async (n) => p.screenshot({ path: '.qa/' + n + '.png' })
    const label = async (text) =>
      p.waitForFunction((t) => window.labels.includes(t), text, { timeout: 3500 })
    await p.getByRole('button', { name: 'Jugar' }).click()
    await p.getByRole('button', { name: 'Entrenamiento' }).click()
    await key('d')
    await key('c')
    await p.waitForTimeout(300)
    await shot('aj-duel')
    assert.match(await p.locator('.preview.blue .sprite').getAttribute('style'), /ajPurple/)
    await key('c')
    await key('Enter')
    await key('Enter')
    await p.waitForTimeout(300)
    await shot('aj-vs')
    await key('Enter')
    await key('q')
    await label('Coca, ¿me cubres en la daily?')
    await p.waitForTimeout(180)
    await shot('aj-phone')
    await p.waitForTimeout(2040)
    await key('r')
    await label('¡ACHÍS!')
    await shot('aj-tissue')
    await p.waitForTimeout(900)
    await p.keyboard.down('d')
    await p.waitForTimeout(990)
    await p.keyboard.up('d')
    await key('t')
    await label('SOLO DE BAJA MÉDICA')
    await label('2 GOLPES')
    await p.waitForTimeout(110)
    await shot('aj-solo')
    await label('5 GOLPES')
    await key('Escape')
    await p.getByRole('button', { name: 'Cómo jugar' }).click()
    await p.waitForTimeout(220)
    await shot('aj-guide')
    assert.match(await p.locator('.guide').innerText(), /Solo de baja médica/)
    assert.deepEqual(errors, [])
    console.log('AJ browser checks passed')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
