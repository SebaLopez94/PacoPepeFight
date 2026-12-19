// Simulated standard gamepads drive the same polling path as connected USB/Bluetooth devices.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const { mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')
mkdirSync('.qa', { recursive: true })
async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message.slice(0, 200)))
    await p.addInitScript(() => {
      const devices = [null, null, null, null]
      window.connect = (index, id) =>
        (devices[index] = id
          ? {
              connected: true,
              index,
              id,
              mapping: 'standard',
              axes: [0, 0],
              buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
            }
          : null)
      Object.defineProperty(navigator, 'getGamepads', { value: () => devices })
      window.words = []
      const write = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        // Each balloon has one speaker tag, even when the line wraps.
        if (/^(?:J[12]|CPU)\s+\/\s+/.test(text))
          window.words.push([this.getTransform().e, this.getTransform().f])
        return write.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(path.resolve('PacoPepeFights.html')).href)
    const waitFrame = () =>
      p.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
      )
    const tap = async (i, b) => {
      for (const state of [true, false]) {
        await p.evaluate(
          ([i, b, down]) => (navigator.getGamepads()[i].buttons[b].pressed = down),
          [i, b, state],
        )
        await waitFrame()
      }
    }
    const connect = async (i, id) => {
      await p.evaluate(([index, name]) => window.connect(index, name), [i, id])
      await waitFrame()
    }
    const page = async (name) =>
      assert.equal(await p.getAttribute('#screen', 'data-page'), name, errors.join(',') || name)
    const shot = async (n) => {
      await p.waitForTimeout(300)
      await p.screenshot({ path: '.qa/' + n + '.png' })
    }
    await p.waitForSelector('.home')
    await connect(1, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)')
    await tap(1, 13)
    await tap(1, 0)
    await page('settings')
    await tap(1, 12)
    await tap(1, 12)
    await tap(1, 0)
    await page('pads')
    await shot('pads')
    const bounds = await p.locator('.layer .option').boundingBox()
    assert.ok(bounds.y + bounds.height < 665, 'pad controls fit above the footer')
    await tap(1, 1)
    await tap(1, 1)
    await tap(1, 12)
    await tap(1, 0)
    await page('modes')
    await tap(1, 0)
    await page('select')
    assert.equal(
      await p.locator('.slot:disabled').count(),
      12 - (await p.locator('.slot .portrait').count()),
    )
    await tap(1, 12)
    await tap(1, 0)
    await page('select')
    await tap(1, 13)
    await tap(1, 4)
    assert.match(await p.locator('.preview.blue').innerText(), /PlayStation/)
    await connect(3, 'Xbox 360 Controller (XInput STANDARD GAMEPAD)')
    await shot('two')
    assert.match(await p.locator('.preview.red').innerText(), /Xbox/)
    await tap(1, 0)
    await page('select')
    await tap(3, 0)
    await page('stage')
    await tap(1, 14)
    assert.equal(await p.locator('.stage.selected').getAttribute('aria-label'), 'Bar Paco Pepe')
    await tap(3, 15)
    assert.equal(await p.locator('.stage.selected').getAttribute('aria-label'), 'Playa de Islantilla')
    await tap(3, 15)
    assert.equal(await p.locator('.stage.selected').getAttribute('aria-label'), 'Las Colombinas')
    await tap(1, 0)
    await tap(3, 0)
    await page('fight')
    await p.waitForTimeout(2300)
    await tap(1, 4)
    await tap(3, 4)
    await shot('bubbles')
    const speech = await p.evaluate(() => window.words)
    assert.ok(new Set(speech.map(([x]) => x)).size >= 2, 'both taunts rendered')
    await tap(3, 9)
    await page('pause')
    await tap(3, 0)
    await page('fight')
    await connect(1, null)
    await page('pause')
    await connect(1, 'DualSense Wireless Controller')
    await tap(1, 9)
    await page('fight')
    await tap(1, 9)
    await tap(1, 12)
    await tap(1, 0)
    await page('home')
    await connect(1, null)
    await connect(3, null)
    const key = (k) => p.keyboard.press(k)
    await key('Enter')
    await key('ArrowDown')
    await key('ArrowDown')
    await key('Enter')
    await page('select')
    await key('Enter')
    await key('Enter')
    await key('Enter')
    await page('fight')
    await p.waitForTimeout(800)
    await p.keyboard.down('d')
    await p.waitForTimeout(1570)
    await p.keyboard.up('d')
    await p.evaluate(() => (window.words = []))
    await key('q')
    await key('o')
    await shot('close')
    const positions = await p.evaluate(() => window.words.slice(-2))
    assert.equal(positions.length, 2)
    assert.ok(positions[1][0] - positions[0][0] > 300)
    await p.waitForTimeout(3000)
    await p.evaluate(() => (window.words = []))
    await waitFrame()
    assert.equal(await p.evaluate(() => window.words.length), 0)
    assert.deepEqual(errors, [])
    console.log('Controller, selection and speech tests passed')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
