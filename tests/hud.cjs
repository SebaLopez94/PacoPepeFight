const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
const fs = require('node:fs')

async function test() {
  fs.mkdirSync('.qa', { recursive: true })
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 1024, height: 576 }, reducedMotion: 'reduce' })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message.slice(0, 200)))
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame
      window.requestAnimationFrame = (f) => {
        if (f.name !== 'frame') return raf(f)
        window.stepFrame = () =>
          f((window.nextHudFrame = (window.nextHudFrame || performance.now()) + 20))
        return 1
      }
    })
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || 'PacoPepeFights.html')).href)
    await p.waitForFunction(() => window.stepFrame !== undefined)
    const click = (label) => p.getByRole('button', { name: label, exact: true }).click({ timeout: 4000 })
    const key = (k) => p.keyboard.press(k)
    await click('Jugar')
    await click('Contra CPU')
    await key('Enter')
    await key('Enter')
    await key('Enter')
    await p.evaluate(() => window.stepFrame())
    await key('Escape')
    await p.waitForTimeout(180)
    assert.match(await p.locator('footer').innerText(), /PROVOCAR/)
    await p.screenshot({ path: '.qa/hud-pause.png' })
    await click('Continuar')
    // Exercise the real results menu with all possible portrait and excuse combinations.
    await p.evaluate(async () => {
      const { Match } = await import('game/combat/combat.ts')
      const { roster } = await import('game/ui/roster.ts')
      window.fighterCount = roster.length
      Match.prototype.step = function () {
        this.fighters = [roster[window.left], roster[window.right]]
        this.players = this.spawn()
        this.winner = window.champ
        this.score = this.winner ? [1, 2] : [2, 1]
        this.phase = 'finished'
      }
    })
    const overflow = await p.evaluate(() => {
      const problems = []
      for (let left = 0; left < window.fighterCount; left++)
        for (let right = 0; right < window.fighterCount; right++) {
          Object.assign(window, { left, right, champ: (left + right) % 2 })
          window.stepFrame()
          const el = document.querySelector('.champion strong')
          if (!el) throw Error('Missing results for ' + left + ' and ' + right)
          if (
            el.scrollWidth > el.offsetWidth + 1 ||
            document.querySelector('.verdict').offsetHeight > 640 ||
            document.querySelector('.champion').offsetHeight > 665 ||
            !document.querySelector('.excuse p').textContent
          )
            problems.push([left, right])
          document.querySelector('[aria-label="Revancha"]').click()
        }
      Object.assign(window, { left: 7, right: 6, champ: 1 })
      window.stepFrame()
      return problems
    })
    await p.waitForTimeout(200)
    await p.screenshot({ path: '.qa/hud-cpu.png' })
    assert.deepEqual(overflow, [])
    assert.match(await p.locator('.champion strong').innerText(), /CPU/)
    assert.deepEqual(errors, [])
    console.log('Pause, CPU and results for all matchups passed')
  } finally {
    await browser.close()
  }
}
test().catch((err) => {
  console.error(err.message.slice(0, 450))
  process.exitCode = 1
})
