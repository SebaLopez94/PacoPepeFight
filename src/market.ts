import type { Move } from './content.ts'

const ink = '#08061d',
  gold = '#ffda44'

export function drawMarket(c: CanvasRenderingContext2D, frame: number, move: Move) {
  const beat = move.beat!
  const phase = (frame % beat) / beat
  const color = frame >= move.active - beat ? gold : '#44ffb2'
  const reach = move.reach
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(30, -74)
  c.lineTo(57, -106)
  c.lineTo(74, -87)
  c.lineTo(104, -126)
  c.lineTo(125, -105)
  c.lineTo(reach, -152)
  c.lineTo(reach - 26, -150)
  c.moveTo(reach, -152)
  c.lineTo(reach - 5, -127)
  for (const [width, stroke] of [
    [13, ink],
    [9, color],
    [3, '#fffde1'],
  ] as const) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
  for (let j = 0; j < 5; j++) {
    const x = 56 + 28 * j
    const y = -82 - ((phase + j / 5) % 1) * 58
    c.fillStyle = ink
    c.fillRect(x - 5, y - 6, 10, 12)
    c.fillStyle = gold
    c.fillRect(x - 4, y - 5, 8, 10)
    c.fillStyle = '#fffdec'
    c.fillRect(x - 2, y - 4, 2, 6)
  }
}

export function drawYen(c: CanvasRenderingContext2D, life: number, dir: number) {
  c.fillStyle = gold
  for (let j = 0; j < 3; j++) c.fillRect(-dir * (16 + ((life + j * 7) % 15)) - 7, -7 + 6 * j, 14, 2)
  for (const [radius, color] of [
    [16, ink],
    [14, gold],
    [12, '#a74615'],
    [11, '#fff194'],
  ] as const) {
    c.fillStyle = color
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.fill()
  }
  // Pixel glyph 金 (gold / money) remains readable without Japanese fonts.
  const glyph = [16, 40, 68, 381, 16, 254, 84, 16, 511]
  c.fillStyle = '#67172a'
  glyph.forEach((row, y) => {
    for (let x = 0; x < 9; x++) if (row & (1 << x)) c.fillRect(x * 2 - 9, y * 2 - 9, 2, 2)
  })
}
