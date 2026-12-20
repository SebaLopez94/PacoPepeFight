const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')

async function test() {
  const { gameServer } = await import('../scripts/serve.mjs')
  const server = gameServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  const browsers = []
  const errors = []
  mkdirSync('.qa', { recursive: true })
  const client = async (wins) => {
    const b = await chromium.launch({
      channel: process.env.BROWSER || 'chrome',
      headless: true,
    })
    browsers.push(b)
    const p = await b.newPage({
      viewport: { width: 1280, height: 720 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    p.on('pageerror', (e) => {
      errors.push(e.message.slice(0, 200))
      console.error(errors.at(-1))
    })
    p.setDefaultTimeout(9500)
    await p.addInitScript(
      (wins) => localStorage.setItem('paco-pepe:v1', JSON.stringify({ wins, seconds: 30, mute: true })),
      wins,
    )
    return p
  }
  const button = (p, name) => p.getByRole('button', { name, exact: true })
  const click = (p, name) => button(p, name).click()
  const page = (p, name) => p.locator('#screen[data-page="' + name + '"]').waitFor()
  const shot = async (p, name) => {
    await p.waitForTimeout(210)
    await p.screenshot({ path: '.qa/net-' + name + '.png' })
  }
  let a, b
  try {
    a = await client(1)
    b = await client(3)
    // Both clients must see the same fight even with different screen widths.
    await b.setViewportSize({ width: 2560, height: 720 })
    const both = (state) => Promise.all([page(a, state), page(b, state)])
    await a.goto(url)
    await click(a, 'Jugar')
    await click(a, 'Jugar online')
    await shot(a, 'portal')
    await click(a, 'Crear sala')
    await button(a, 'Copiar enlace').waitFor()
    await click(a, 'Copiar enlace')
    const invite = await a.evaluate(() => navigator.clipboard.readText())
    assert.ok(invite.startsWith(url + '#sala='))
    await click(a, 'Paco Pepe')
    for (
      let i = 0;
      i < 4 && (await a.locator('.map-preview strong').textContent()) !== 'Rave de Malpica';
      i++
    )
      await click(a, 'Escenario siguiente')
    await shot(a, 'room')
    await b.goto(invite)
    await page(b, 'online')
    let lostJoin = false
    await b.route('**/api/rooms', async (route) => {
      if (!lostJoin && route.request().postDataJSON().op === 'join') {
        const reply = await route.fetch()
        assert.ok(reply.ok())
        lostJoin = true
        await route.abort()
      } else await route.continue()
    })
    assert.equal((await b.locator('#room-code').inputValue()).replace('-', ''), invite.split('=')[1])
    await b.keyboard.press('Enter')
    await Promise.all([a, b].map((p) => button(p, 'Estoy listo').waitFor()))
    assert.ok(lostJoin)
    await click(b, 'Fede')
    await a.locator('.net-fighter.away [aria-label="Fede"]').waitFor()
    assert.equal(await b.locator('.map-preview strong').textContent(), 'Rave de Malpica')
    assert.equal(await b.locator('[data-map]').count(), 0)
    await click(a, 'Churumbel')
    await click(b, 'Estoy listo')
    await shot(a, 'connected')
    await click(a, 'Estoy listo')
    await both('versus')
    await both('fight')
    assert.equal(await a.locator('#world').evaluate(c => c.width), 1280)
    assert.equal(await b.locator('#world').evaluate(c => c.width), 2560)
    const sockets = [...server.relay.clients]
    assert.equal(sockets.length, 2)
    sockets[0].terminate()
    await a.getByText('RECONECTANDO').waitFor()
    await a
      .locator('[data-ping]')
      .filter({ hasText: /\d+ ms/ })
      .waitFor()
    assert.ok([...server.relay.clients].every((ws) => !sockets.includes(ws)))
    await b.keyboard.press('q')
    await a.waitForTimeout(2400)
    await b.keyboard.press('q')
    await shot(b, 'fight')
    for (let i = 0; i < 115; i++) {
      await a.keyboard.press('r')
      await a.waitForTimeout(270)
      if (await button(a, 'Revancha').count()) break
    }
    await both('results')
    assert.equal(
      await a.locator('.final-score').textContent(),
      await b.locator('.final-score').textContent(),
    )
    assert.match(await a.locator('.final-score').textContent(), /1 [–-] 0/)
    await click(a, 'Revancha')
    await click(b, 'Aceptar revancha')
    await both('fight')
    for (let i = 0; i < 130; i++) {
      await b.keyboard.press('r')
      await b.waitForTimeout(270)
      if (await button(b, 'Revancha').count()) break
    }
    await both('results')
    await click(b, 'Volver a la sala')
    await both('room')
    await click(b, 'Paco Pepe')
    await a.locator('.net-fighter.away [aria-label="Paco Pepe"]').waitFor()
    await click(a, 'Estoy listo')
    await click(b, 'Estoy listo')
    await both('fight')
    await b.keyboard.press('Escape')
    await page(b, 'fight')
    await b.keyboard.press('Escape')
    await both('online')
    await a.locator('#room-code').fill('AAAAAAAA')
    await a.keyboard.press('Enter')
    await a.getByText('La sala no existe o ha caducado.').waitFor()
    await click(b, 'Crear sala')
    await button(b, 'Copiar enlace').waitFor()
    const code = await b.locator('#invite').textContent()
    await a.locator('#room-code').fill(code.toLowerCase())
    await click(a, 'Unirse a sala')
    await button(a, 'Estoy listo').waitFor()
    await b.keyboard.press('Escape')
    await both('online')
    assert.deepEqual(errors, [])
    console.log(
      'Online 1v1 OK: lost join response, invite, picks, arena, socket recovery, KO, rematch, exit, code and disconnect',
    )
  } catch (e) {
    for (const [i, p] of [a, b].entries())
      if (p) {
        console.error((await p.locator('#screen').innerText()).slice(0, 350))
        await shot(p, 'failure' + i)
      }
    throw e
  } finally {
    await Promise.all(browsers.map((b) => b.close()))
    server.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
