// The text reads left to right even when the cinematic mirrors the stage.
export function boom(c: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(c.getTransform().a < 0 ? -scale : scale, scale)
  c.rotate(-0.09)
  c.lineJoin = 'round'
  c.beginPath()
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    const radius = i % 2 ? 0.73 : 1 + (i % 5) * 0.044
    c.lineTo(Math.cos(a) * 88 * radius, Math.sin(a) * 33 * radius)
  }
  c.closePath()
  c.strokeStyle = '#140e29'
  c.lineWidth = 6
  c.stroke()
  c.fillStyle = '#ff472c'
  c.fill()
  c.lineWidth = 2
  c.strokeStyle = '#ffdf40'
  c.stroke()
  c.transform(1, 0, -0.16, 1, 0, 0)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '1000 29px "Arial Black", Arial, sans-serif'
  c.lineWidth = 5
  c.strokeStyle = '#120e25'
  c.strokeText('¡BOOOOOM!', 0, 4, 149)
  c.strokeText('¡BOOOOOM!', 0, 0, 149)
  c.fillStyle = '#fff6b8'
  c.fillText('¡BOOOOOM!', 0, 0, 149)
  c.restore()
}
