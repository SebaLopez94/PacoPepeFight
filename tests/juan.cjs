const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
require('node:fs').mkdirSync('.qa', { recursive: true })
async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    await p.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText
      window.labels = new Set()
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        window.labels.add(text)
        return draw.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(process.cwd() + '/PacoPepeFights.html').href)
    p.setDefaultTimeout(6000)
    const button = (name) => p.getByRole('button', { name, exact: true })
    const key = (k) => p.keyboard.press(k)
    const shot = (id) => p.screenshot({ path: '.qa/juan-' + id + '.png' })
    await button('Jugar').click()
    await button('Entrenamiento').click()
    const slot = button('Juan de la Palmilla')
    await slot.hover()
    for (let n = Number(await slot.getAttribute('data-slot')); n > 0; n--) await key('c')
    await p.locator('.blue .sprite[style*="juanBlue"]').waitFor()
    await shot('selection')
    await key('Enter')
    await key('Enter')
    await shot('vs')
    await key('Enter')
    await p.waitForFunction(() => window.labels.has('PACIENCIA  3 / 3'))
    await key('q')
    await p.waitForTimeout(900)
    await p.keyboard.down('d')
    await p.waitForTimeout(1550)
    await p.keyboard.up('d')
    await key('t')
    await p.waitForFunction(() => window.labels.has('¡NO HAY JUEGO'))
    await p.waitForTimeout(290)
    await shot('super')
    await p.waitForFunction(() => window.labels.has('¡PLAS!'))
    await shot('slap')
    await p.waitForFunction(() => window.labels.has('4 GOLPES'))
    await p.waitForTimeout(1300)
    await shot('angry')
    await key('Escape')
    await button('Cómo jugar').click()
    assert.match(await p.locator('.guide').innerText(), /Ni una papa más/i)
    await shot('help')
    assert.deepEqual(errors, [])
    console.log('Juan selection, mirror, super and guide passed')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
