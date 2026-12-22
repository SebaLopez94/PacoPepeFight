const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')

async function test() {
  const { gameServer } = await import('../scripts/serve.mjs')
  fs.mkdirSync('.qa', { recursive: true })
  const { hostPage } = await import('../sdk/index.ts')
  const server = gameServer()
  // A second site serves the same player under its own path.
  const base = '/test/demo-1'
  const unmount = (req) => {
    if (req.url.startsWith(base + '/')) req.url = req.url.slice(base.length)
  }
  server.prependListener('request', (req, res) => {
    if (req.url.startsWith(base + '/play/?')) {
      const end = res.end.bind(res)
      res.end = (html) => end(hostPage(String(html), { base, seat: true }))
    }
    unmount(req)
  })
  server.prependListener('upgrade', unmount)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port + '/play/?pack=liga'
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  const errors = []
  const client = async (mobile = false) => {
    const p = await browser.newPage(
      mobile
        ? { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1280, height: 720 } },
    )
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().slice(0, 150))
    })
    return p
  }
  const press = async (p, name) => p.getByRole('button', { name, exact: true }).click()
  const screen = async (p, page) =>
    p.locator('#screen[data-page="' + page + '"]').waitFor({ state: 'attached' })
  try {
    const p = await client()
    const paths = []
    p.on('request', (req) => paths.push(new URL(req.url()).pathname))
    await p.goto(url)
    await screen(p, 'home')
    assert.equal(await p.title(), 'Liga de Chatarra')
    assert.equal(
      paths.some((path) => /bot-\d+\.webp/.test(path)),
      false,
    )
    await p.screenshot({ path: '.qa/pack-home.png' })
    await press(p, 'Jugar')
    await press(p, 'Dos jugadores')
    assert.equal(await p.locator('.slot').count(), 20)
    await p.waitForFunction(() => document.querySelector('.sprite.animated'))
    await p.screenshot({ path: '.qa/pack-grid.png' })
    await press(p, 'Nitro')
    await press(p, 'Voltio')
    await screen(p, 'stage')
    await p.keyboard.press('Enter')
    await p.keyboard.press('Enter')
    await screen(p, 'fight')
    await p.waitForTimeout(2600)
    assert.match(await p.locator('#fight-status').textContent(), /Nitro/)
    await p.screenshot({ path: '.qa/pack-fight.png' })
    await p.keyboard.press('Escape')
    await press(p, 'Cómo jugar')
    assert.equal(await p.locator('.combo-card').count(), 2)
    assert.ok(paths.some((path) => path.endsWith('bot-20.webp')))
    assert.ok(!paths.some((path) => path.endsWith('bot-9.webp')))
    // A shared link skips the menus once. Reloading lands on the main menu.
    const shared = await client(true)
    await shared.goto(url + '#pelea')
    await screen(shared, 'versus')
    assert.equal(shared.url(), url)
    await screen(shared, 'fight')
    assert.match(await shared.locator('#fight-status').textContent(), /Voltio.*Tuerca/)
    await shared.reload()
    await screen(shared, 'home')
    await shared.close()
    const hosted = new URL(base + '/play/?pack=liga', url).href
    const pair = [await client(), await client()]
    const mounted = []
    for (const player of pair) {
      player.on('request', (req) => mounted.push(req.url()))
      player.on('websocket', (ws) => mounted.push(ws.url()))
    }
    const [owner, friend] = pair
    await owner.addInitScript(() => {
      navigator.clipboard.writeText = async (text) => void (window.copied = text)
    })
    await owner.goto(hosted)
    await press(owner, 'Jugar')
    await press(owner, 'Jugar online')
    await press(owner, 'Crear sala')
    await owner.locator('[data-copy]').click()
    const invite = new URL(await owner.evaluate(() => window.copied))
    assert.equal(invite.pathname, base + '/play/')
    assert.equal(invite.hash, '#sala=' + invite.searchParams.get('seat'))
    await friend.goto(invite.href)
    await press(friend, 'Unirse a sala')
    await press(friend, 'Nitro')
    await press(friend, 'Estoy listo')
    await press(owner, 'Estoy listo')
    for (const player of pair) await screen(player, 'fight')
    const outside = mounted.filter(
      (u) => /^(https?|ws):/.test(u) && !new URL(u).pathname.startsWith(base),
    )
    assert.deepEqual(outside, [])
    assert.ok(mounted.some((u) => u.startsWith('ws:') && u.endsWith(base + '/api/relay')))
    for (const player of pair) await player.close()
    // A second roster on the exact same HTML. No engine build between games.
    const data = JSON.parse(fs.readFileSync('content/liga/game.json', 'utf8'))
    data.fighters = data.fighters.slice(0, 2)
    data.stages = data.stages.slice(0, 1)
    data.title = 'Liga invitada'
    data.accent = '#000000'
    data.fighters[0].identity.name = '純 & Sol'
    data.fighters[0].appearance.alternate = 'bot-19.webp'
    const requestStart = paths.length
    data.online = false
    data.contentVersion++
    delete data.fighters[1].dialogue.rivals
    await p.route('**/packs/liga/game.json', (route) => route.fulfill({ json: data }))
    await p.goto(url)
    await screen(p, 'home')
    assert.equal(await p.title(), data.title)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    assert.notEqual(
      await p.locator('#game').evaluate((el) => getComputedStyle(el).getPropertyValue('--gold').trim()),
      '#000000',
    )
    await p.keyboard.press('Tab')
    await p.keyboard.press('ArrowDown')
    assert.equal(await p.locator(':focus').getAttribute('aria-label'), 'Ajustes')
    await p.keyboard.press('Enter')
    await screen(p, 'settings')
    await p.keyboard.press('Tab')
    const focused = await p.locator(':focus').getAttribute('data-id')
    assert.ok(focused)
    await p.keyboard.press('ArrowRight')
    assert.equal(await p.locator(':focus').getAttribute('data-id'), focused)
    await p.keyboard.press('Escape')
    await press(p, 'Jugar')
    assert.equal(await p.getByText('Jugar online').count(), 0)
    await press(p, 'Cómo jugar')
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('button.selected').getAttribute('aria-label'), 'Cómo jugar')
    await press(p, 'Contra CPU')
    assert.equal(await p.locator('.slot:not(:disabled)').count(), 2)
    await p.screenshot({ path: '.qa/pack-row.png' })
    assert.equal(await p.locator('.slot[aria-pressed=true]').count(), 1)
    assert.equal(await p.locator('.preview.red .identity text').textContent(), '純 & Sol')
    await p.keyboard.press('ArrowUp')
    await p.waitForFunction(() => document.querySelector('.preview.blue canvas.animated'))
    assert.ok(paths.slice(requestStart).some((path) => path.endsWith('bot-19.webp')))
    await press(p, 'Tuerca')
    await screen(p, 'stage')
    assert.equal(await p.locator('.stage').count(), 1)
    assert.ok(!paths.slice(requestStart).some((path) => path.endsWith('bot-9.webp')))
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await p.unrouteAll()
    const guest = await client(true)
    for (const page of [p, guest]) {
      await page.goto(url)
      await press(page, 'Jugar')
      await press(page, 'Jugar online')
    }
    const art = await p
      .locator('.net-art')
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).backgroundImage))
    assert.equal(art.length, 2)
    assert.ok(art.every((url) => url.includes('/packs/liga/')))
    await press(p, 'Crear sala')
    await p.locator('[data-copy]').waitFor()
    await guest.locator('#room-code').fill(await p.locator('#invite').innerText())
    await press(guest, 'Unirse a sala')
    await press(guest, 'Nitro')
    await press(guest, 'Estoy listo')
    await press(p, 'Estoy listo')
    await screen(p, 'fight')
    await screen(guest, 'fight')
    await guest.locator('#touch [data-key="special"]').tap()
    await p.waitForTimeout(600)
    if (fs.existsSync('PacoPepeFights-liga.html')) {
      await p.goto(pathToFileURL('PacoPepeFights-liga.html').href)
      await screen(p, 'home')
      await press(p, 'Jugar')
      await press(p, 'Entrenamiento')
      await press(p, 'Rayo')
      await screen(p, 'stage')
      // Exercise the real renderer with only the exported graphics. A preset
      // must never need the original game's portraits or cinematic sheets.
      const exercised = await p.evaluate(async () => {
        const { AssetStore, loadGame } = await import('game/packs/assets.ts')
        const { Match } = await import('game/combat/combat.ts')
        const { Renderer } = await import('game/render/renderer.ts')
        const { defaults, input, palette } = await import('game/core/content.ts')
        const game = await loadGame()
        const store = new AssetStore(game)
        await store.preload()
        const settings = defaults()
        const canvas = document.createElement('canvas')
        canvas.width = 1280
        canvas.height = 720
        const renderer = new Renderer(canvas, store.images, settings)
        const results = []
        for (const [i, profile] of game.fighters.entries()) {
          const pair = [profile, game.fighters[(i + 1) % game.fighters.length]]
          store.select(pair)
          for (let n = 0; n < 150 && !pair.every((_, j) => store.images[palette(pair, j)]); n++) {
            await new Promise((resolve) => setTimeout(resolve, 10))
          }
          if (!pair.every((_, j) => store.images[palette(pair, j)]))
            throw Error('Missing palette ' + profile.id)
          renderer.arena = game.stages[i % game.stages.length]
          renderer.reset()
          renderer.resize(i % 2 ? 300 : 0)
          const match = new Match('versus', settings, pair)
          match.phase = 'playing'
          const [a, b] = match.players
          a.x = 280
          b.x = 330
          a.energy = 100
          const life = b.hp
          for (let tick = 0; tick < 200; tick++) {
            match.step([tick ? input() : input(['super'], ['super']), input()])
            renderer.effects(match)
            if (tick % 10 === 0 || match.events.length)
              renderer.fight(match, 1000 + (tick * 1000) / 60, 0)
          }
          if (b.hp < life) results.push(profile.id)
        }
        return results
      })
      assert.equal(new Set(exercised).size, 20)
    }
    await p.route('**/packs/liga/game.json', (route) =>
      route.fulfill({ json: { ...data, gameId: 'otra' } }),
    )
    await p.goto(url)
    await p.getByRole('alert').waitFor()
    assert.match(await p.getByRole('alert').innerText(), /no corresponde al enlace/)
    assert.equal(await p.getByRole('button', { name: 'Jugar' }).count(), 0)
    assert.deepEqual(errors, [])
    console.log(
      'Runtime pack, dynamic selection, local, online, touch, lazy loading and pack isolation passed',
    )
  } finally {
    if (errors.length) console.error(errors)
    await browser.close()
    server.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
