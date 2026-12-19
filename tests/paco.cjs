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
    const shot = (id) => p.screenshot({ path: '.qa/paco-' + id + '.png' })
    await button('Jugar').waitFor()
    await shot('home')
    await button('Jugar').click()
    await button('Entrenamiento').click()
    const slot = button('Paco Pepe')
    await slot.hover()
    for (let n = Number(await slot.getAttribute('data-slot')); n > 0; n--) await key('c')
    await p.locator('.blue .sprite[style*="pacoPlum"]').waitFor()
    await shot('selection')
    await key('Enter')
    await key('Enter')
    await shot('vs')
    await key('Enter')

    await p.waitForFunction(() => window.labels.has('INVENTOS  0 / 3'))
    await key('r')
    await p.waitForFunction(() => window.labels.has('TOSTÁ A DOMICILIO'))
    await p.waitForTimeout(510)
    await shot('toast')
    await p.waitForFunction(() => window.labels.has('INVENTOS  1 / 3'))
    await p.keyboard.down('d')
    await p.waitForTimeout(1900)
    await p.keyboard.up('d')
    await key('t')
    await p.waitForFunction(() => window.labels.has('¡NO TOQUES'))
    await p.waitForTimeout(280)
    await shot('super')
    await p.waitForFunction(() => window.labels.has('¡CLIC!'))
    await shot('spring')
    await p.waitForFunction(() => window.labels.has('4 GOLPES'))
    await p.waitForTimeout(920)
    await key('Escape')
    await button('Cómo jugar').click()
    assert.match(await p.locator('.guide').innerText(), /Desayuno completo/i)
    await shot('help')
    assert.deepEqual(errors, [])
    console.log('Paco Pepe: cover, mirror, toast, counter, super and guide passed')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 500))
  process.exitCode = 1
})
