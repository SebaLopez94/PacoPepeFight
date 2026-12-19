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
    const shot = (id) => p.screenshot({ path: '.qa/emilio-' + id + '.png' })
    await button('Jugar').click()
    await button('Entrenamiento').click()
    const slot = button('Emilio El Palini')
    await slot.hover()
    for (let n = Number(await slot.getAttribute('data-slot')); n > 0; n--) await key('c')
    await p.locator('.blue .sprite[style*="emilioRed"]').waitFor()
    await shot('selection')
    await key('Enter')
    await key('Enter')
    await shot('vs')
    await key('Enter')
    await p.waitForFunction(() => window.labels.has('HORAS EXTRA  ·  +8 ENERGÍA'))
    await key('r')
    await p.waitForFunction(
      () => window.labels.has('La última calá') || window.labels.has('LA ÚLTIMA CALÁ'),
    )
    await p.keyboard.down('d')
    await p.waitForTimeout(1700)
    await p.keyboard.up('d')
    await key('t')
    await p.waitForFunction(() => window.labels.has('¡MÁQUINA'))
    await p.waitForFunction(() => window.labels.has('¡MÁQUINA A 180 BPM!'))
    assert.deepEqual(errors, [])
    console.log('Emilio: selection, mirror, projectile and super passed')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 500))
  process.exitCode = 1
})
