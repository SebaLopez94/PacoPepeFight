import type { Move } from '../../core/content.ts'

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
