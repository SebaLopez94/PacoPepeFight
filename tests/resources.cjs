const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync, readdirSync } = require('node:fs')
const { basename } = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')

async function test() {
  const { gameServer } = await import('../scripts/serve.mjs')
  const server = gameServer()
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + server.address().port + '/'
    const expected = {}
    for (const file of readdirSync('assets', { recursive: true }).filter((name) => name.endsWith('.webp'))) {
      const bytes = readFileSync('assets/' + file)
      expected[basename(file, '.webp')] = createHash('sha256').update(bytes).digest('hex')
    }
    const p = await browser.newPage()
    p.setDefaultTimeout(10000)
    const home = async () => {
      await p.locator('.home, #screen[role=alert]').first().waitFor({ state: 'attached' })
      assert.equal(
        await p.locator('#screen').getAttribute('data-page'),
        'home',
        await p.locator('#screen').textContent(),
      )
    }
    // Read every graphic, even the arcade sheets decoded only after selection.
    async function checkArt() {
      await home()
      const hashes = await p.evaluate(async () => {
        const { loadGame } = await import('game/packs/assets.ts')
        const { sources } = await loadGame()
        const hashes = {}
        for (const [name, url] of Object.entries(sources)) {
          if (!url.startsWith('blob:')) throw Error('Expected a local graphic: ' + name)
          const data = await (await fetch(url)).arrayBuffer()
          const digest = await crypto.subtle.digest('SHA-256', data)
          hashes[name] = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(
            '',
          )
        }
        return hashes
      })
      assert.deepEqual(hashes, expected)
    }
    await p.goto(url)
    await checkArt()
    // Preparing two costumes per fighter must not allocate an output tile per pose.
    const buffers = await p.evaluate(async () => {
      const { AssetStore, loadGame } = await import('game/packs/assets.ts')
      const { Renderer } = await import('game/render/renderer.ts')
      const { defaults } = await import('game/core/content.ts')
      const game = await loadGame()
      const store = new AssetStore(game)
      await store.preload()
      const view = new Renderer(document.createElement('canvas'), store.images, defaults())
      const proto = CanvasRenderingContext2D.prototype
      const create = proto.createImageData
      let total = 0
      proto.createImageData = function (...args) {
        total++
        return create.apply(this, args)
      }
      try {
        for (const fighter of game.fighters) Array.from(view.prepare([fighter, fighter]))
        return total
      } finally {
        proto.createImageData = create
      }
    })
    assert.ok(buffers <= 1, 'Expected one shared output buffer, got ' + buffers)
    await p.reload()
    await home()
    const resources = await p.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((e) => e.name.startsWith(location.origin + '/art/'))
        .map((e) => e.transferSize),
    )
    assert.ok(resources.length)
    assert.ok(
      resources.every((bytes) => bytes === 0),
      'Graphics were downloaded again',
    )
    // A partial response must not be interpreted as a complete sheet.
    await p.route('**/art/*.bin', (route) => route.fulfill({ body: 'truncated' }))
    await p.reload()
    await p.locator('#screen[role=alert]').waitFor({ state: 'attached' })
    assert.match(await p.locator('#screen').textContent(), /incompleta/)
    await p.unrouteAll()
    await p.context().setOffline(true)
    await p.addInitScript(() => {
      Uint8Array.fromBase64 = undefined
    })
    await p.goto(pathToFileURL('PacoPepeFights.html').href)
    await checkArt()
    console.log(
      Object.keys(expected).length,
      'WebPs identical online and offline, cache and truncated downloads checked',
    )
  } finally {
    await browser.close()
    server.close()
  }
}
test().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
