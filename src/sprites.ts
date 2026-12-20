export const atlasColumns = 3
export const tile = 224
export function drawCel(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  width: number,
  height = width,
  grade = false,
) {
  c.drawImage(
    image,
    (index % atlasColumns) * tile,
    Math.floor(index / atlasColumns) * tile,
    tile,
    tile,
    x,
    y,
    width,
    height,
  )
  // Pilar's sheet should read the same in both directions, including in the close-up.
  if (!grade || c.getTransform().a >= 0) return
  c.save()
  c.translate(x, y)
  c.scale(width / tile, height / tile)
  c.transform(-1, 0, -0.08, 1, 181, 82)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 26, 34)
  c.fillStyle = '#eb161d'
  c.fillRect(3, 2, 5, 29)
  c.fillRect(3, 2, 20, 5)
  c.fillRect(3, 14, 15, 5)
  c.restore()
}
