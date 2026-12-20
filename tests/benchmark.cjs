// Synchronous selection + layout, followed by 180 scripted frames in Islantilla.
// Includes a readback to flush the canvas. This does not measure display FPS.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
;(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const paths = process.argv.slice(2)
    if (!paths.length) paths.push('PacoPepeFights.html')
    for (const file of paths) {
      const p = await b.newPage()
      p.on('pageerror', (err) => {
        process.exitCode = 1
        console.error(err.message.slice(0, 200))
      })
      await p.addInitScript(() => {
        // Replay the same background events and animation phases for every build.
        let seed = 123456
        Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
        const orig = window.requestAnimationFrame
        window.requestAnimationFrame = (f) => {
          if (f.name === 'frame') {
            window.gameFrame = f
            window.readyAt ??= performance.now()
            return 1
          }
          return orig(f)
        }
      })
      await p.goto(pathToFileURL(path.resolve(file)).href)
      await p.waitForFunction(() => window.gameFrame !== undefined)
      const result = await p.evaluate(() => {
        const click = (name) =>
          [...document.querySelectorAll('button')].find((x) => x.ariaLabel === name).click()
        click('Jugar')
        click('Entrenamiento')
        const t = performance.now()
        const tiles = [...document.querySelectorAll('.slot:enabled')]
        for (let i = 0; i < 30; i++) {
          tiles[i % tiles.length].dispatchEvent(
            new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }),
          )
          document.querySelector('.preview .sprite').getBoundingClientRect()
        }
        const hover = performance.now() - t
        click('Coca')
        const enter = () =>
          document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, code: 'Enter' }))
        for (let i = 0; i < 4 && document.querySelector('#screen').dataset.page !== 'fight'; i++) enter()
        if (document.querySelector('#screen').dataset.page !== 'fight')
          throw Error('Training unavailable')
        let now = 10000
        const tick = () => window.gameFrame((now += 1000 / 60))
        for (let i = 0; i < 25; i++) tick()
        const ctx = document.querySelector('canvas').getContext('2d')
        const count = {}
        for (const k of ['fillRect', 'drawImage', 'strokeText', 'fillText', 'putImageData']) {
          const f = ctx[k]
          ctx[k] = function (...args) {
            count[k] = (count[k] || 0) + 1
            return f.apply(this, args)
          }
        }
        const start = performance.now()
        for (let i = 0; i < 180; i++) tick()
        ctx.getImageData(0, 0, 1, 1)
        const trainingMs = performance.now() - start
        return {
          ready: window.readyAt,
          css: document.querySelector('#game').style.cssText.length,
          selectionMs: hover,
          trainingMs,
          count,
        }
      })
      console.log(file, result)
      await p.close()
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e.message.slice(0, 600))
  process.exitCode = 1
})
