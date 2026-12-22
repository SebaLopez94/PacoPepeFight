// Coordinates are in game pixels, with the origin on the camera gimbal.
export function drone(c: CanvasRenderingContext2D, t: number, scale = 1) {
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const ink = '#100f2b'
  c.save()
  c.scale(scale, scale)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    block(5, -5, 9, 5, ink)
    block(10, -9, 6, 7, ink)
    block(11, -7, 4, 3, '#ff9345')
    block(6, -4, 6, 2, '#acb8cc')
    const rotor = 3 + Math.round(6 * Math.abs(Math.sin(t * 1.35)))
    block(13 - rotor, -10, 2 * rotor, 2, ink)
    block(13 - rotor, -10, rotor, 1, '#e6fbff')
    block(6, 1, 3, 7, ink)
    block(6, 7, 6, 2, ink)
    c.restore()
  }
  block(-9, -7, 18, 11, ink)
  block(-7, -6, 14, 4, '#e5f5ff')
  block(-6, -5, 4, 2, t % 8 < 4 ? '#ff3e1a' : '#fead45')
  block(-5, -4, 10, 10, ink)
  block(-3, -2, 6, 6, '#1083ac')
  block(-2, -2, 3, 3, '#82fff3')
  block(-1, -2, 2, 1, '#fff')
  c.restore()
}
