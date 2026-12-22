export type Art = Record<string, HTMLImageElement>
export const gold = '#ffda44',
  ink = '#08061d'

// Shared drawing primitives. The game loop owns the canvas and its transform.
export class CanvasPainter {
  readonly c: CanvasRenderingContext2D
  readonly art: Art
  constructor(context: CanvasRenderingContext2D, art: Art) {
    this.c = context
    this.art = art
  }
  text(
    label: string,
    x: number,
    y: number,
    size: number,
    color = '#fff7e2',
    align: CanvasTextAlign = 'center',
  ) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.transform(1, 0, -0.09, 1, 0, 0)
    c.font = '900 ' + size + 'px Arial, sans-serif'
    c.textAlign = align
    c.lineJoin = 'round'
    c.lineWidth = Math.max(2, size * 0.14)
    c.strokeStyle = ink
    c.strokeText(label, 0, 0)
    c.fillStyle = color
    c.fillText(label, 0, 0)
    c.restore()
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color
    this.c.fillRect(x, y, w, h)
  }
  glow(x: number, y: number, r: number, color: string) {
    const grad = this.c.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, '#ff912500')
    this.c.fillStyle = grad
    this.c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
}
