const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    mkdirSync('.qa', { recursive: true })
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    p.setDefaultTimeout(5000)
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || 'PacoPepeFights.html')).href)
    const button = (name) => p.getByRole('button', { name, exact: true })
    const key = (text) => p.keyboard.press(text)
    const bar = 'Bar Paco Pepe',
      beach = 'Playa de Islantilla',
      fair = 'Las Colombinas',
      rave = 'Rave de Malpica'
    const selected = async (name) =>
      assert.equal(await button(name).getAttribute('aria-pressed'), 'true')
    const checkFight = async (name) => {
      assert.equal(await p.locator('h1 svg').getAttribute('aria-label'), name)
      await key('Enter')
      await p.waitForTimeout(300)
      assert.equal(await p.locator('#screen').getAttribute('data-page'), 'fight')
      const sky = await p
        .locator('canvas')
        .evaluate((canvas) => {
          // A firework can cross any single sky pixel during the transition.
          // Touch controls add scenery on both sides. Sample relative to the ring.
          const pixels = canvas.getContext('2d').getImageData(canvas.width / 2 - 99, 159, 32, 32).data
          const channels = [[], [], []]
          for (let i = 0; i < pixels.length; i += 4)
            for (let j = 0; j < 3; j++) channels[j].push(pixels[i + j])
          return channels.map(values => values.sort((a,b) => a-b)[512])
        })
      if (name === fair) assert.ok(sky[2] < 165 && sky[0] < 85, 'night sky')
      else assert.equal(sky[2] > sky[0], name === beach)
    }
    await button('Jugar').click()
    await button('Entrenamiento').click()
    await button('Coca').click()
    await selected(beach)
    await p.waitForTimeout(250)
    await p.screenshot({ path: '.qa/stages.png' })
    await button(bar).hover()
    await selected(bar)
    await key('ArrowRight')
    await selected(beach)
    await key('Enter')
    await key('Escape')
    await selected(beach)
    await key('Escape')
    await key('Enter')
    await button(bar).tap()
    await checkFight(bar)
    await key('Escape')
    await button('Reiniciar').click()
    await key('Escape')
    await button('Menú principal').click()
    await button('Jugar').click()
    await button('Entrenamiento').click()
    await button('AJ').click()
    await selected(bar)
    await button(beach).click()
    await checkFight(beach)
    await p.screenshot({ path: '.qa/islantilla.png' })
    await key('Escape')
    await button('Menú principal').click()
    await button('Jugar').click()
    await button('Entrenamiento').click()
    await button('Pilar').click()
    await selected(beach)
    await key('ArrowRight')
    await selected(fair)
    await key('ArrowRight')
    await selected(rave)
    await p.waitForTimeout(250)
    await p.screenshot({ path: '.qa/malpica-menu.png' })
    await key('Enter')
    await p.waitForTimeout(180)
    const cardsFit = await p.locator('.fighter').evaluateAll(cards => cards.map(card => {
      const box = card.getBoundingClientRect()
      const sprite = card.querySelector('canvas').getBoundingClientRect()
      return sprite.left >= box.left && sprite.right <= box.right &&
        sprite.top >= box.top && sprite.bottom <= box.bottom
    }))
    assert.deepEqual(cardsFit, [true, true])
    await p.screenshot({ path: '.qa/versus.png' })
    await key('Enter')
    await p.waitForTimeout(550)
    assert.equal(await p.locator('#screen').getAttribute('data-page'), 'fight')
    await p.screenshot({ path: '.qa/malpica-fight.png' })
    await key('Escape')
    await button('Menú principal').click()
    await button('Jugar').click()
    await button('Entrenamiento').click()
    await button('Pilar').click()
    await selected(rave)
    await key('ArrowRight')
    await selected(bar)
    await button(fair).hover()
    await selected(fair)
    await p.waitForTimeout(250)
    await p.screenshot({ path: '.qa/colombinas-menu.png' })
    await key('Enter')
    await key('Escape')
    await selected(fair)
    await button(fair).tap()
    await checkFight(fair)
    await p.screenshot({ path: '.qa/colombinas-fight.png' })
    const fireworks = await p.evaluate(async () => {
      const { colombinas } = await import('game/render/stages/colombinas.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const ctx = canvas.getContext('2d')
      return [false, true].map((enabled) => {
        ctx.clearRect(0, 0, 640, 360)
        colombinas(ctx, 970, enabled)
        return ctx.getImageData(240, 40, 100, 105).data.some(Boolean)
      })
    })
    assert.deepEqual(fireworks, [false, true])
    await key('Escape')
    await button('Reiniciar').click()
    assert.equal(await p.locator('#screen').getAttribute('data-page'), 'fight')
    // Sample the finished dissolve on both canvas layouts, away from the HUD.
    // Touch mode frees the embedded artwork after startup.
    const desktop = await browser.newPage()
    await desktop.goto(p.url())
    const distinct = await desktop.evaluate(async () => {
      const { Renderer } = await import('game/render/renderer.ts')
      const { arenas, defaults } = await import('game/core/content.ts')
      const src = JSON.parse(document.getElementById('assets').textContent)
      const images = {}
      await Promise.all(arenas.flatMap(a => ['', 'Late', 'Wide', 'WideLate'].map(async suffix => {
        const key = a.image + suffix
        const image = new Image()
        image.src = src[key]
        await image.decode()
        images[key] = image
      })))
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const renderer = new Renderer(canvas, images, defaults())
      const sample = mix => {
        renderer.backdrop(0, true, mix)
        return canvas.getContext('2d').getImageData(canvas.width / 2 - 200, 80, 400, 200).data
      }
      return [0, 320].flatMap(wing => {
        renderer.resize(wing)
        return arenas.map(a => {
          renderer.arena = a
          const early = sample(0), late = sample(1)
          // A single frame at mid-transition must not change the whole image.
          const middle = sample(0.5), next = sample(0.505)
          let step = 0
          let diff = 0
          for (let i = 0; i < early.length; i += 4) {
            diff += Math.abs(early[i] - late[i])
            step += Math.abs(middle[i] - next[i])
          }
          return diff > 400 * 200 * 5 && step < 400 * 200 * 4
        })
      })
    })
    assert.deepEqual(distinct, Array(8).fill(true))
    assert.deepEqual(errors, [])
    console.log('All four stages passed via pointer, touch, keyboard and back navigation')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
