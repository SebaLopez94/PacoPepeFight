const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function run() {
  const { gameServer } = await import('../scripts/serve.mjs')
  const server = gameServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
  const errors = []
  async function client(width, height) {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)))
    await p.goto(url)
    await p.locator('.home').waitFor()
    // Observe the actual simulation, including inputs replayed by the online peer.
    await p.evaluate(async () => {
      const { Match } = await import('game/combat/combat.ts')
      const step = Match.prototype.step
      window.edges = [[], []]
      Match.prototype.step = function (keys) {
        window.held = keys.map((k) => [...k.held])
        keys.forEach((k, i) => {
          if (k.pressed.size) window.edges[i].push([...k.pressed])
        })
        step.call(this, keys)
        window.x = this.players[0].x
      }
    })
    return p
  }
  const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap()
  try {
    const p = await client(390, 844)
    const pad = p.locator('#touch')
    const key = (name) => pad.locator('[data-key="' + name + '"]')
    const point = async (name, id) => {
      const { x, y, width, height } = await key(name).boundingBox()
      return { x: x + width / 2, y: y + height / 2, id }
    }
    const cdp = await p.context().newCDPSession(p)
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const pinch = async (inward = false) => {
      const points = (d) => [
        { x: 190 - d, y: 405, id: 1 },
        { x: 190 + d, y: 405, id: 2 },
      ]
      await send('touchStart', ...points(inward ? 145 : 25))
      for (let d = 35; d <= 145; d += 10) await send('touchMove', ...points(inward ? 170 - d : d))
      await send('touchEnd')
      await p.waitForFunction(() => visualViewport.scale === 1)
      assert.equal(await p.evaluate(() => visualViewport.scale), 1)
    }
    const artSize = () =>
      p.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .filter((e) => e.name.startsWith(location.origin + '/art/'))
          .reduce((n, e) => n + e.encodedBodySize, 0),
      )
    const initialBytes = await artSize()
    assert.ok(initialBytes > 0 && initialBytes < 2 * 1024 * 1024)
    await pinch()
    // A user returning with magnification already active can still zoom out.
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 })
    await p.locator('body.zoomed').waitFor()
    await pinch(true)
    await tap(p, 'Jugar')
    await tap(p, 'Entrenamiento')
    assert.equal(await p.locator('#screen kbd').count(), 0)
    await tap(p, 'Seba')
    assert.equal(await p.locator('[data-side="1"]').getAttribute('aria-pressed'), 'true')
    assert.ok(await p.getByRole('button', { name: 'Elegir mapa' }).isDisabled())
    await tap(p, 'Pilar')
    await tap(p, 'Cambiar rival')
    await tap(p, 'AJ')
    assert.deepEqual(await p.locator('.pick-name').allTextContents(), ['Seba', 'AJ'])
    assert.ok((await artSize()) < 6 * 1024 * 1024)
    await tap(p, 'Elegir mapa')
    await tap(p, 'Bar Paco Pepe')
    assert.equal(await p.locator('.stage.selected').getAttribute('aria-label'), 'Bar Paco Pepe')
    await tap(p, 'Volver')
    assert.deepEqual(await p.locator('.pick-name').allTextContents(), ['Seba', 'AJ'])
    await tap(p, 'Elegir mapa')
    await tap(p, 'Las Colombinas')
    await tap(p, 'Luchar')
    await pad.waitFor()
    assert.ok((await artSize()) < 18 * 1024 * 1024)
    await pinch()
    await p.waitForFunction(() => window.x > 0)
    const initial = await p.evaluate(() => window.x)
    const right = await point('right', 1)
    await send('touchStart', right)
    await p.waitForFunction((x) => window.x > x + 5, initial)
    const jab = await point('jab', 2)
    await send('touchStart', right, jab)
    await p.waitForFunction(() => held[0].includes('right') && held[0].includes('jab'))
    await send('touchEnd', jab)
    await p.waitForFunction(() => held[0].includes('right') && !held[0].includes('jab'))
    await send('touchMove', { ...right, y: (await point('up', 1)).y })
    await p.waitForFunction(() => held[0].includes('right') && held[0].includes('up'))
    await send('touchCancel')
    await p.waitForFunction(() => !held[0].length)
    assert.equal(await p.evaluate(() => edges[0].filter((k) => k.includes('right')).length), 1)
    await key('grab').tap()
    await p.waitForFunction(() => edges[0].some((k) => k.includes('jab') && k.includes('kick')))
    // With orientation locked the DOM turns, but the touch coordinates do not.
    await tap(p, 'Girar pantalla')
    await p.locator('#touch.rails').waitFor()
    await send('touchStart', await point('right', 1))
    await p.waitForFunction(() => held[0].includes('right') && !held[0].includes('down'))
    await send('touchEnd')
    await tap(p, 'Girar pantalla')
    await p.locator('.tall-fight #touch').waitFor()
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [667, 320],
      [740, 280],
      [844, 390],
      [768, 1024],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForFunction(
        () =>
          document.querySelector('#surface').offsetWidth === innerWidth &&
          document.body.classList.contains('tall-fight') === innerWidth < innerHeight,
      )
      for (const button of await pad.locator('button').all()) {
        const r = await button.boundingBox()
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height)
      }
      const game = await p.locator('#game').boundingBox()
      if (width < height) {
        assert.ok(game.y + game.height <= (await p.locator('.touch-menu').boundingBox()).y)
      } else {
        assert.ok(game.height >= height - 1, 'Landscape controls should not shrink the stage')
        assert.ok(game.width >= width - 1)
        const left = await p.locator('.touch-left').boundingBox()
        const right = await p.locator('.touch-right').boundingBox()
        assert.ok(right.x - left.x - left.width > width * 0.6)
      }
    }
    for (const name of ['punch', 'kick', 'heavy', 'special', 'super', 'taunt', 'left', 'down']) {
      await key(name).tap()
      await p.waitForFunction((name) => edges[0].some((k) => k.includes(name)), name)
    }
    await tap(p, 'Pausa')
    assert.equal(await pad.isVisible(), false)
    await tap(p, 'Continuar')
    await p.waitForFunction(() => !held[0].length)
    await send('touchStart', await point('left', 1))
    await p.waitForFunction(() => held[0].includes('left'))
    await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForFunction(() => !held[0].length)
    await send('touchEnd')
    await tap(p, 'Pausa')
    await tap(p, 'Menú principal')
    await tap(p, 'Jugar')
    await tap(p, 'Contra CPU')
    await tap(p, 'Coca')
    await tap(p, 'Coca')
    assert.deepEqual(await p.locator('.pick-name').allTextContents(), ['Coca', 'Coca'])
    await tap(p, 'Cambiar luchador')
    await tap(p, 'Pilar')
    assert.deepEqual(await p.locator('.pick-name').allTextContents(), ['Pilar', 'Coca'])
    // Failed combat downloads must not start a match with missing sprites.
    await p.route('**/art/*.bin', (route) => route.abort())
    await tap(p, 'Elegir mapa')
    await tap(p, 'Las Colombinas')
    await tap(p, 'Luchar')
    await p.locator('[data-retry]').waitFor()
    assert.equal(await pad.isVisible(), false)
    await p.unrouteAll()
    await tap(p, 'Reintentar descarga')
    await pad.waitFor()
    await p.evaluate(() => {
      window.edges = [[], []]
    })
    await key('punch').tap()
    await p.waitForFunction(() => edges[0].some((k) => k.includes('punch')))
    await tap(p, 'Pausa')
    await tap(p, 'Menú principal')
    await p.setViewportSize({ width: 390, height: 844 })
    const guest = await client(812, 375)
    for (const page of [p, guest]) {
      await tap(page, 'Jugar')
      await tap(page, 'Jugar online')
    }
    await tap(p, 'Crear sala')
    await p.locator('[data-copy]').waitFor()
    await guest.locator('#room-code').fill(await p.locator('#invite').innerText())
    await tap(guest, 'Unirse a sala')
    await tap(guest, 'Fede')
    await tap(guest, 'Estoy listo')
    await tap(p, 'Estoy listo')
    await pad.waitFor()
    await guest.locator('#touch [data-key="special"]').tap()
    await p.waitForFunction(() => edges[1].some((k) => k.includes('special')))
    await tap(guest, 'Salir de la partida')
    await tap(guest, 'Salir de la partida')
    await p.locator('#room-code').waitFor()
    assert.deepEqual(errors, [])
    console.log('Mobile menus, multi-touch, rotation, pause and online guest input passed')
  } finally {
    await browser.close()
    server.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 500), e.stack.split('\n').slice(-4))
  process.exitCode = 1
})
