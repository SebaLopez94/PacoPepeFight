const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
;(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  const errors = []
  fs.mkdirSync('.qa', { recursive: true })
  try {
    const p = await b.newPage({ viewport: { width: 1180, height: 800 } })
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    const seek = async (n) =>
      p.locator('#studio input').evaluate((el, n) => {
        el.value = n
        el.dispatchEvent(new Event('input'))
      }, n)
    for (const name of ['liga', 'paco']) {
      const url = pathToFileURL(name === 'liga' ? 'PacoPepeFights-liga.html' : 'PacoPepeFights.html')
      url.searchParams.set('preview', 'ultimate')
      await p.goto(url.href)
      await p.locator('#play').click()
      await p.waitForFunction(() => document.querySelector('#play').textContent === 'Reproducir')
      await seek(112)
      await p.click('#prev')
      assert.equal(await p.locator('#studio input').inputValue(), '111')
      await p.click('#next')
      assert.equal(await p.locator('#studio input').inputValue(), '112')
      await p.screenshot({ path: '.qa/ult-' + name + '.png' })
      const total = await p.locator('#owner option').count()
      assert.equal(total, name === 'liga' ? 20 : 10)
      await p.selectOption('#case', 'KO')
      for (let i = 0; i < total; i++) {
        await p.selectOption('#owner', { index: i })
        await p.waitForFunction(() => document.querySelector('#status').textContent.includes(' / '))
        for (const n of [20, 45, 58, 87, 108]) await seek(n)
        assert.match(await p.locator('#phase').innerText(), /KO/)
      }
      if (name === 'liga') {
        url.searchParams.set('fighter', 'bot-14')
        await p.goto(url.href)
        await p.waitForFunction(() =>
          document.querySelector('#status')?.textContent.includes('Alud de chatarra'),
        )
        assert.equal(await p.locator('#owner').inputValue(), 'Titanio')
        await seek(144)
        assert.match(await p.locator('#phase').innerText(), /Remate/)
        await p.screenshot({ path: '.qa/ult-snow.png' })
        await p.emulateMedia({ reducedMotion: 'reduce' })
        await seek(62)
        await seek(144)
        await p.emulateMedia({ reducedMotion: 'no-preference' })
        await p.selectOption('#target', { index: 1 })
        await p.selectOption('#owner', { index: 0 })
        await p.selectOption('#case', 'Impacto')
        for (const kind of await p.locator('#kind option').allTextContents()) {
          await p.selectOption('#kind', kind)
          await p.waitForFunction(() => document.querySelector('#status').textContent.includes(' / '))
          await seek(115)
          assert.match(await p.locator('#phase').innerText(), /[1-9] golpes?/, kind)
        }
        await p.selectOption('#kind', 'rush')
        const themes = await p.locator('#theme option').allTextContents()
        assert.equal(themes.length, 21)
        const frames = new Set()
        for (const theme of themes.slice(1)) {
          await p.selectOption('#theme', theme)
          await p.waitForFunction(
            (name) => document.querySelector('#status').textContent.endsWith(name),
            theme,
          )
          await seek(112)
          const pixels = await p.locator('#studio canvas').evaluate((canvas) => canvas.toDataURL())
          frames.add(require('node:crypto').createHash('sha256').update(pixels).digest('hex'))
        }
        assert.ok(frames.size >= 5, 'the five families of backdrops should be distinguishable')
        await p.selectOption('#theme', 'Original')
        for (const [example, pos, label] of [
          ['Defensa', 50, 'Bloqueo'],
          ['Fuera de alcance', 87, 'Recuperación'],
          ['Interrupción', 47, 'Interrupción'],
          ['Choque', 62, 'Choque'],
        ]) {
          await p.selectOption('#case', example)
          await seek(pos)
          assert.ok((await p.locator('#phase').innerText()).includes(label), example)
        }
      }
      await p.setViewportSize({ width: 390, height: 844 })
      await p.emulateMedia({ reducedMotion: 'reduce' })
      await seek(105)
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await p.screenshot({ path: '.qa/ult-mobile-' + name + '.png' })
      await p.setViewportSize({ width: 1180, height: 800 })
      await p.emulateMedia({ reducedMotion: 'no-preference' })
    }
    assert.deepEqual(errors, [])
    console.log('30 fighters, 12 mechanics, 6 outcomes, mobile and reduced motion OK')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
