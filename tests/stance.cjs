// Check the actual pixels in the standalone file, including both costumes.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'PacoPepeFights.html')).href)
    const count = await page.evaluate(async () => {
      const { drawStance } = await import('game/stance.ts')
      const { roster } = await import('game/roster.ts')
      const { tile } = await import('game/sprites.ts')
      const assets = JSON.parse(document.getElementById('assets').textContent)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = tile
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.translate(tile / 2, tile)
      let checked = 0
      for (const fighter of roster) {
        const poses = ['idle']
        if (fighter.id === 'juan') poses.push('fedUp')
        if (fighter.id === 'coca') poses.push('chair')
        for (const key of fighter.colors) {
          const image = new Image()
          image.src = assets[key]
          await image.decode()
          for (const pose of poses) {
            function render(t) {
              ctx.clearRect(-tile / 2, -tile, tile, tile)
              drawStance(ctx, image, fighter.id, pose, tile, t, 0)
              return new Uint32Array(ctx.getImageData(0, 0, tile, tile).data.buffer)
            }
            const start = render(0)
            // Idle breathing must leave even the knees and the chair stationary.
            const floor = tile * (pose === 'chair' ? 148 : 156)
            if (start.slice(floor).filter((v) => v >>> 24 > 100).length < 100)
              throw Error(key + ' ' + pose + ' missing feet')
            for (const t of [0.5, 1.3, 2.4, 3.8]) {
              const next = render(t)
              if (next.subarray(floor).some((v, i) => v !== start[floor + i]))
                throw Error(key + ' ' + pose + ' moving legs or chair')
              if (!next.subarray(0, 130 * tile).some((v, i) => v !== start[i]))
                throw Error(key + ' ' + pose + ' frozen upper body')
            }
            if (render(0).some((v, i) => v !== start[i]))
              throw Error(key + ' ' + pose + ' pose depends on frame history')
            checked++
          }
        }
      }
      return checked
    })
    console.log(count + ' stances checked for moving upper body and fixed ground contact')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 400))
  process.exitCode = 1
})
