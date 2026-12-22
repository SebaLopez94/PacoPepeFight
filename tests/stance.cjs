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
      const { drawStance } = await import('game/animation/stance.ts')
      const { drawJump, jumpFrame } = await import('game/animation/jump.ts')
      const { roster } = await import('game/ui/roster.ts')
      const { tile } = await import('game/animation/sprites.ts')
      const { arenas, defaults, input, poses: cells } = await import('game/core/content.ts')
      const { Match } = await import('game/combat/combat.ts')
      const { sprite } = await import('game/animation/animation.ts')
      const { arcadeFrame, arcadeCells } = await import('game/animation/arcade.ts')
      const { FighterPainter } = await import('game/render/fighter-painter.ts')
      const { CanvasPainter } = await import('game/render/canvas-painter.ts')
      const { Wardrobe } = await import('game/animation/wear.ts')
      const assets = JSON.parse(document.getElementById('assets').textContent)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = tile
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.translate(tile / 2, tile)
      let checked = 0
      for (const fighter of roster) {
        const sheet = new Image()
        const sheetName = 'arcade_' + fighter.id
        sheet.src = assets[sheetName]
        await sheet.decode()
        const poses = ['idle']
        if (fighter.id === 'juan') poses.push('fedUp')
        if (fighter.id === 'coca') poses.push('chair')
        for (const key of fighter.colors) {
          const image = new Image()
          image.src = assets[key]
          await image.decode()
          // Check actual renderer calls, including the mirrored costume. Even
          // between ticks each body must come from exactly one complete cel.
          const c = document.createElement('canvas').getContext('2d', { alpha: false })
          c.scale(2, 2)
          const wardrobe = new Wardrobe()
          const view = new FighterPainter(
            new CanvasPainter(c, { [key]: image, [sheetName]: sheet }),
            wardrobe,
          )
          // Strike cels are lit on a transparent surface before the final
          // mirrored draw. Verify both passes and their composed scale.
          const layer = wardrobe.begin()
          const draw = layer.drawImage.bind(layer)
          const composite = c.drawImage.bind(c)
          let copies = 0
          c.drawImage = (source, ...args) => {
            if (source === layer.canvas) {
              copies++
              const t = c.getTransform()
              const sx = (t.a * args[2]) / source.width
              const sy = (t.d * args[3]) / source.height
              if (
                Math.abs(sx * (224 / 170) - (side ? -2 : 2)) > 1e-5 ||
                Math.abs(sy * (224 / 170) - 2) > 1e-5 ||
                t.b ||
                t.c
              )
                throw Error(key + ' distorted costume layer')
            }
            composite(source, ...args)
          }
          const side = fighter.colors.indexOf(key)
          let draws, expected, sourceAtlas
          layer.drawImage = (source, ...args) => {
            if (source === image || source === sheet) {
              const cols = source === image ? 3 : 5
              draws++
              const [x, y, w, h, , , dw, dh] = args
              const t = layer.getTransform()
              if (
                source !== sourceAtlas ||
                x !== (expected % cols) * tile ||
                y !== Math.floor(expected / cols) * tile ||
                w !== tile ||
                h !== tile ||
                dw !== 170 ||
                dh !== 170 ||
                Math.abs(t.a - tile / 170) > 1e-5 ||
                Math.abs(t.d - tile / 170) > 1e-5 ||
                t.b ||
                t.c
              )
                throw Error(key + ' split or distorted strike drawing')
            }
            draw(source, ...args)
          }
          for (const attack of ['jab', 'punch', 'kick', 'heavy']) {
            const m = new Match('versus', defaults(), [fighter, fighter])
            m.phase = 'playing'
            m.step([input([], [attack]), input([], [attack])])
            const p = m.players[side]
            for (let tick = 0; p.action && tick < 60; tick++) {
              const frame = arcadeFrame(p, m, p.action)
              sourceAtlas = typeof frame === 'number' ? sheet : image
              expected =
                typeof frame === 'number' ? frame + arcadeCells * side : cells[frame ?? sprite(p, m)]
              draws = copies = 0
              view.draw(p, m, 0.5, arenas[1], 0, false)
              if (draws !== 1 || copies !== 1)
                throw Error(key + ' ' + attack + ' expected a single complete drawing')
              m.step([input(), input()])
            }
          }
          for (const pose of poses) {
            function render(t, health = 1) {
              ctx.clearRect(-tile / 2, -tile, tile, tile)
              drawStance(ctx, image, fighter.id, pose, tile, t, 0, undefined, undefined, health)
              return new Uint32Array(ctx.getImageData(0, 0, tile, tile).data.buffer)
            }
            const start = render(0)
            if (pose !== 'chair') {
              const m = new Match('versus', defaults(), [fighter, fighter])
              m.phase = 'playing'
              const p = m.players[side]
              if (pose === 'fedUp') p.temper = 100
              for (let t = 1; t <= 51; t++) {
                const keys = [input(), input()]
                if (t === 1) keys[side] = input([], ['up'])
                m.step(keys)
                const frame = jumpFrame(p, m.tick, 1)
                if (!frame || (frame.phase !== 'flex' && frame.phase !== 'land')) continue
                ctx.clearRect(-tile / 2, -tile, tile, tile)
                ctx.save()
                ctx.translate(0, -p.height)
                drawJump(ctx, image, p, frame, tile, m.tick, 1)
                ctx.restore()
                const soles = new Uint32Array(ctx.getImageData(0, tile - 10, tile, 10).data.buffer)
                if (soles.some((pixel, i) => pixel !== start[start.length - soles.length + i]))
                  throw Error(key + ' ' + pose + ' sliding shoes during ' + frame.phase)
              }
            }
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
            if (pose === 'idle') {
              const tired = render(0.4, 0.1)
              if (tired.subarray(floor).some((v, i) => v !== start[floor + i]))
                throw Error(key + ' feet moved when tired')
              if (!tired.some((v, i) => v !== start[i])) throw Error(key + ' missing breath')
            }
            if (render(0).some((v, i) => v !== start[i]))
              throw Error(key + ' ' + pose + ' pose depends on frame history')
            checked++
          }
        }
      }
      return checked
    })
    console.log(
      count +
        ' stances checked for fixed ground contact, both costumes checked for intact attack sprites',
    )
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 400))
  process.exitCode = 1
})
