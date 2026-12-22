// Coordinates in the game's 640 × 360 space, aligned with the sea in the background.
export function coast(c: CanvasRenderingContext2D, time: number, width = 640) {
  c.save()
  const t = Math.floor(time / 60)
  if (!water) {
    water = document.createElement('canvas')
    water.width = 350
    water.height = 52
  }
  if (t !== waterTick) {
    const pen = water.getContext('2d')!
    pen.clearRect(0, 0, water.width, water.height)
    pen.save()
    pen.translate(-148, -170)
    paintWater(pen, t)
    pen.restore()
    waterTick = t
  }
  c.imageSmoothingEnabled = false
  c.drawImage(water, 148, 170)
  // A small flock glides between wingbeats.
  for (let i = 0; i < 3; i++) {
    const x = 320 - width / 2 + Math.round((time * 0.023) % (width + 125)) - 25 - i * 27
    const y = Math.round(98 + [0, 11, -7][i] + 8 * Math.sin(time / 1440 + i))
    const wing = [2, 1, 0, -1, 0, 1, 1, 1, 1, 1][Math.floor(t / 2 + i * 3) % 10]
    c.fillStyle = '#244361'
    c.fillRect(x - 2, y, 5, 2)
    for (const side of [-1, 1]) {
      c.fillRect(x + side * 4 - 2, y - wing, 5, 2)
      c.fillRect(x + side * 7 - 1, y - wing * 2, 3, 2)
    }
    c.fillStyle = '#fffaea'
    c.fillRect(x - 2, y, 5, 1)
    for (const side of [-1, 1]) c.fillRect(x + side * 4 - 2, y - wing, 5, 1)
  }
  c.restore()
}

// Foam and glints change every 60 ms. The birds still move at the display rate.
let water: HTMLCanvasElement | undefined
let waterTick = -1
function paintWater(c: CanvasRenderingContext2D, t: number) {
  // The gaps leave the swimmers, parasols and boat in front of the foam.
  for (const [left, right] of [
    [151, 170],
    [204, 216],
    [233, 387],
    [409, 451],
    [476, 492],
  ]) {
    for (let x = left; x < right; x += 3) {
      const swell = Math.sin(t / 8 + x / 24)
      const y = Math.round(211 + 2.8 * swell + Math.cos(x / 4))
      c.fillStyle = '#62d8df80'
      c.fillRect(x, y - 2, 3, 3)
      c.fillStyle = '#fffff4ca'
      c.fillRect(x, y, 3, 1 + Number(Math.cos(x + t / 4) > 0.3))
    }
  }
  c.fillStyle = '#fffde5'
  for (let i = 0; i < 38; i++) {
    const x = 164 + ((97 * i) % 310),
      y = 175 + ((13 * i) % 16)
    const s = Math.sin(t / 4 + i * 7)
    if (s < 0.35) continue
    c.fillRect(x - 2, y, Math.round(5 * s), 1)
    if (s > 0.94) c.fillRect(x, y - 1, 1, 3)
  }
}
