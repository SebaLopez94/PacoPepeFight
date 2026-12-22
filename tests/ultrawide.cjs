const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
const fs = require('node:fs')

async function run() {
  const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    fs.mkdirSync('.qa', { recursive: true })
    const p = await b.newPage({ viewport: { width: 1720, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    p.setDefaultTimeout(6000)
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || 'PacoPepeFights.html')).href)
    const button = (name) => p.getByRole('button', { name, exact: true })
    const check = async (width, height, tag) => {
      await p.setViewportSize({ width, height })
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
      const box = await p.locator('#world').boundingBox()
      const scale = Math.min(width / 1280, height / 720)
      assert.ok(Math.abs(box.width - Math.min(width, 2560 * scale)) < 2 * scale + 0.1, tag)
      assert.ok(Math.abs(box.height - scale * 720) < 0.1)
      const content = await p.locator('#screen').boundingBox()
      assert.ok(Math.abs(content.width - scale * 1280) < 0.1)
      assert.ok(Math.abs(content.x + content.width / 2 - width / 2) < 0.1)
      const sides = await p.locator('#world').evaluate((canvas) => {
        const c = canvas.getContext('2d')
        return [0, canvas.width - 2].map((x) =>
          c.getImageData(x, 148, 2, 430).data.some((v, i) => i % 4 !== 3 && v > 10),
        )
      })
      assert.deepEqual(sides, [true, true], tag)
      await p.screenshot({ path: '.qa/wide-' + tag + '.png' })
    }
    await button('Jugar').waitFor()
    await check(1720, 720, 'cover-ui')
    await button('Jugar').click()
    await button('Entrenamiento').click()
    await check(2560, 720, 'select')
    await button('Pilar').click()
    await check(1680, 720, 'map')
    await button('Playa de Islantilla').click()
    await p.keyboard.press('Enter')
    await p.locator('#screen[data-page=fight]').waitFor()
    await check(3440, 1440, 'fight')
    await check(1280, 720, 'standard')
    await check(1024, 768, 'narrow')
    await p.keyboard.press('Escape')
    await check(2560, 720, 'paused')
    await p.keyboard.press('Escape')
    await check(1920, 800, 'resume')
    await check(2560, 720, 'superwide')
    await p.evaluate(async () => {
      const { Street } = await import('game/render/stages/street.ts')
      const draw = Street.prototype.draw
      window.streetDraws = 0
      Street.prototype.draw = function (...args) {
        window.streetDraws++
        return draw.apply(this, args)
      }
    })
    await p.waitForFunction(() => window.streetDraws > 1)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await check(1680, 720, 'reduced')
    const paused = await p.evaluate(() => window.streetDraws)
    await check(1280, 720, 'reduced-standard')
    assert.equal(await p.evaluate(() => window.streetDraws), paused)
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.waitForFunction((last) => window.streetDraws > last, paused)

    // Let each venue run through two full shuffles without waiting on the wall clock.
    const events = await p.evaluate(async () => {
      const { Street, scenery } = await import('game/render/stages/street.ts')
      const { arenas } = await import('game/core/content.ts')
      const atlas = new Image()
      atlas.src = JSON.parse(document.getElementById('assets').textContent).street
      await atlas.decode()
      if (atlas.width !== 448 || atlas.height !== 1456) throw Error('Street sprite atlas')
      const canvas = document.createElement('canvas')
      canvas.width = 2560
      canvas.height = 720
      const c = canvas.getContext('2d')
      c.setTransform(2, 0, 0, 2, 640, 0)
      c.fillText = c.strokeText = (text) => {
        throw Error('Unexpected scenery text: ' + text)
      }
      const draw = c.drawImage.bind(c)
      const frames = new Set()
      c.drawImage = (sheet, x, y, ...rest) => {
        const index = (4 * y + x) / 112
        if (!Number.isInteger(index) || index < 0 || index >= 52) throw Error('Invalid frame')
        frames.add(index)
        draw(sheet, x, y, ...rest)
      }
      // One distinctive frame from each scene. The closed loo is permanent.
      const expected = {
        bar: [34, 51, 47],
        islantilla: [24, 41, 43],
        colombinas: [48, 17, 35],
        malpica: [32, 36, 46],
      }
      return arenas.map(({ image }) => {
        const street = new Street()
        frames.clear()
        const order = []
        let last = -1
        for (let i = 0; i < 80 * 5; i++) {
          scenery(c, image, i * 200)
          street.advance(0.2)
          street.draw(c, atlas, image, i < 200 ? 0 : 1, i < 200)
          if (street.event !== last && street.event >= 0) order.push(street.event)
          last = street.event
          if (c.getTransform().e !== 640 || c.globalAlpha !== 1) throw Error('Canvas state leaked')
        }
        if (!expected[image].every((id) => frames.has(id))) throw Error('Missing gag in ' + image)
        return order
      })
    })
    for (const order of events) {
      assert.equal(new Set(order.slice(0, 3)).size, 3)
      assert.equal(new Set(order.slice(3, 6)).size, 3)
      assert.notEqual(order[2], order[3])
    }
    assert.deepEqual(errors, [])
    console.log('Panoramas, safe area and live resize OK')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
