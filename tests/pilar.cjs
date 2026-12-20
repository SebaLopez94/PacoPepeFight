const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
require('node:fs').mkdirSync('.qa', { recursive: true })

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message.slice(0, 250)))
    await p.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText
      window.labels = new Set()
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        window.labels.add(text)
        return draw.call(this, text, ...args)
      }
    })
    await p.goto(pathToFileURL(process.cwd() + '/PacoPepeFights.html').href)
    // Wait for the simulated fighter to recover, even when Chrome drops frames.
    await p.evaluate(async () => {
      const { Match } = await import('game/combat.ts')
      const step = Match.prototype.step
      Match.prototype.step = function (...args) {
        const result = step.apply(this, args)
        const rival = this.players[1]
        window.rivalReady = !this.finale && !this.freeze && !rival.stun && !rival.down && !rival.action
        return result
      }
    })
    const press = (key) => p.keyboard.press(key)
    const shot = (name) => p.screenshot({ path: '.qa/pilar-' + name + '.png' })
    const label = (name) => p.waitForFunction((t) => window.labels.has(t), name, { timeout: 5000 })
    await p.getByRole('button', { name: 'Jugar' }).click()
    await p.getByRole('button', { name: 'Entrenamiento' }).click()
    const slot = Number(await p.getByRole('button', { name: 'Pilar' }).getAttribute('data-slot'))
    for (let i = 0; i < Math.floor(slot / 4); i++) await press('s')
    for (let i = 0; i < slot % 4; i++) await press('d')
    for (let i = 0; i < slot; i++) await press('c')
    await p.waitForTimeout(300)
    assert.match(await p.locator('.preview.blue .sprite').getAttribute('style'), /pilarMint/)
    await shot('duel')
    await press('Enter')
    await press('Enter')
    await p.waitForTimeout(300)
    await shot('vs')
    await press('Enter')
    await press('q')
    await label('Este ha entregado en blanco.')
    await shot('marking')
    await p.waitForTimeout(2100)
    await press('r')
    await label('¡SACAD MEDIO FOLIO!')
    await p.waitForTimeout(350)
    await shot('plane')
    await p.waitForTimeout(850)
    await p.keyboard.down('d')
    await press('r')
    await label('¡PARTE DIRECTO A ISÉNECA!')
    await p.keyboard.up('d')
    await p.waitForTimeout(240)
    await shot('tablet')
    await p.waitForTimeout(900)
    await press('t')
    await label('WENT')
    await shot('lesson')
    await label('4 GOLPES')
    await label('¡SIN RECREO!')
    await shot('finish')
    await p.waitForFunction(() => window.rivalReady, undefined, { timeout: 8000 })
    await p.evaluate(() => window.labels.clear())
    await press('i')
    await label('¡SIN RECREO!')
    await shot('reverse')
    await press('Escape')
    await p.getByRole('button', { name: 'Cómo jugar' }).click()
    assert.match(await p.locator('.guide').innerText(), /Go, went… ¡a septiembre!/)
    assert.deepEqual(errors, [])
    console.log('Pilar browser checks passed')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
