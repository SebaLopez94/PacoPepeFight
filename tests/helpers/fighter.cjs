const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const { mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')

module.exports = function fighterTest(id, scenario) {
  run(id, scenario).catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}

async function run(id, scenario) {
  mkdirSync('.qa', { recursive: true })
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.setDefaultTimeout(7500)
    p.on('pageerror', (err) => errors.push(err.message))
    await p.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText
      window.labels = new Set()
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        window.labels.add(text)
        return draw.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(resolve('PacoPepeFights.html')).href)
    const button = (name) => p.getByRole('button', { name, exact: true })
    const key = (k) => p.keyboard.press(k)
    const shot = (name) => p.screenshot({ path: '.qa/' + id + '-' + name + '.png' })
    const label = (text) => p.waitForFunction((t) => window.labels.has(t), text)

    async function mirror(name, alternate, method) {
      await button('Jugar').click()
      await button('Entrenamiento').click()
      const tile = button(name)
      const slot = Number(await tile.getAttribute('data-slot'))
      assert.ok(Number.isInteger(slot) && slot > 0, name)
      if (method === 'hover') {
        await tile.hover()
      } else {
        const columns = await p
          .locator('.roster')
          .evaluate((el) => Number(el.style.getPropertyValue('--columns')))
        assert.ok(Number.isInteger(columns) && columns > 0)
        for (let i = 0; i < Math.floor(slot / columns); i++) await key('s')
        for (let i = 0; i < slot % columns; i++) await key('d')
      }
      for (let i = 0; i < slot; i++) await key('c')
      await p.locator('.preview.blue .sprite[style*="' + alternate + '"]').waitFor()
      await shot(method === 'hover' ? 'selection' : 'duel')
    }

    await scenario({ p, button, key, shot, label, mirror })
    assert.deepEqual(errors, [])
    console.log(id + ' browser checks passed')
  } finally {
    await browser.close()
  }
}
