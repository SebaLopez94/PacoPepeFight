import { drawCel, tile } from './sprites.ts'

// Bind the artwork once to a sparse mesh. Rasterise into a reused transparent
// tile so that adjacent bones share edges even at fractional coordinates.
const grid = 4
type Vertex = { u: number; v: number; x: number; y: number; side: number }
export type Detail = [x: number, y: number, radius: number, travel: number]

// Each draw copies the tile synchronously. Only source pixels and mesh data
// belong to a pose. Share the output canvas and pixel buffer across all poses.
function makeScratch() {
  const surface = document.createElement('canvas')
  surface.width = surface.height = tile
  const ctx = surface.getContext('2d', { willReadFrequently: true })!
  const pixels = ctx.createImageData(tile, tile)
  return { surface, ctx, pixels, target: new Uint32Array(pixels.data.buffer) }
}
let scratch: ReturnType<typeof makeScratch> | undefined

function blend(a: number, b: number, t: number) {
  const mask = 0x00ff00ff
  const rb = (((a & mask) * (256 - t) + (b & mask) * t) >>> 8) & mask
  const ga = (((a >>> 8) & mask) * (256 - t) + ((b >>> 8) & mask) * t) & 0xff00ff00
  return rb | ga
}

export class Skin {
  private output = (scratch ??= makeScratch())
  private sources: Uint32Array[]
  private faces: Vertex[] = []
  readonly joints: Vertex[] = []
  private loose?: { details: Detail[]; weights: Float32Array }

  // Compute the falloff once per drawing, never by sampling the posed image.
  flutter(details: Detail[], dx: number, dy: number) {
    if (this.loose?.details !== details) {
      const weights = new Float32Array(this.joints.length)
      this.joints.forEach(({ u, v }, i) => {
        for (const [x, y, radius, travel] of details) {
          const w = Math.max(0, 1 - ((u - x) ** 2 + (v - y) ** 2) / (radius * radius))
          weights[i] += travel * w * w
        }
      })
      this.loose = { details, weights }
    }
    for (let i = 0; i < this.joints.length; i++) {
      const w = this.loose.weights[i]
      this.joints[i].x += dx * w
      this.joints[i].y += dy * w
    }
  }

  constructor(image: HTMLImageElement, frame: number, split?: (y: number) => number) {
    const { ctx } = this.output
    ctx.clearRect(0, 0, tile, tile)
    drawCel(ctx, image, frame, 0, 0, tile)
    const source = new Uint32Array(ctx.getImageData(0, 0, tile, tile).data.buffer)
    this.sources = [source]
    if (!split) this.bind(source, 0)
    else {
      // Juan's toes overlap. Mask before filtering, so the opposite shoe
      // cannot bleed into a moving foot through the texture sampler.
      const rear = source.slice(),
        front = source.slice()
      this.sources.push(front, rear)
      for (let y = 0; y < tile; y++) {
        const x = split(y) || split(y + 1)
        if (!x) continue
        rear.fill(0, y * tile + x, (y + 1) * tile)
        front.fill(0, y * tile, y * tile + x)
      }
      this.bind(source, 0, split)
      this.bind(front, 1, split)
      this.bind(rear, 2, split)
    }
  }
  private bind(source: Uint32Array, side: number, split?: (y: number) => number) {
    const points = new Map<number, Vertex>()
    const point = (u: number, v: number, side: number) => {
      const key = v * (tile + 1) + u
      let p = points.get(key)
      if (!p) {
        p = { u, v, x: u, y: v, side }
        points.set(key, p)
        this.joints.push(p)
      }
      return p
    }
    for (let v = 0; v < tile; v += grid) {
      if (Boolean(split?.(v)) !== Boolean(side)) continue
      cell: for (let u = 0; u < tile; u += grid) {
        for (let y = Math.max(0, v - 1); y < Math.min(tile, v + grid + 1); y++) {
          for (let x = Math.max(0, u - 1); x < Math.min(tile, u + grid + 1); x++) {
            if (!source[y * tile + x]) continue
            const a = point(u, v, side),
              b = point(u + grid, v, side),
              c = point(u, v + grid, side),
              d = point(u + grid, v + grid, side)
            this.faces.push(a, b, c, d, c, b)
            continue cell
          }
        }
      }
    }
  }

  private triangle(a: Vertex, b: Vertex, c: Vertex) {
    const bx = b.x - a.x,
      by = b.y - a.y,
      cx = c.x - a.x,
      cy = c.y - a.y
    const det = bx * cy - cx * by
    if (det <= 0.001) return
    // Each face starts as a right triangle in the unposed atlas.
    const k = (b.u - a.u) / det
    const du = cy * k,
      dv = -by * k
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5))
    const y1 = Math.min(tile, Math.ceil(Math.max(a.y, b.y, c.y) - 0.5))
    const src = this.sources[a.side]
    const target = this.output.target
    for (let y = y0; y < y1; y++) {
      const py = y + 0.5
      const ab = a.y <= py !== b.y <= py
      const ac = a.y <= py !== c.y <= py
      const other = ab && ac ? 0 : b.x + ((py - b.y) * (c.x - b.x)) / (c.y - b.y)
      const l = ab ? a.x + ((py - a.y) * bx) / by : other
      const r = ac ? a.x + ((py - a.y) * cx) / cy : other
      const start = Math.max(0, Math.ceil(Math.min(l, r) - 0.5))
      const end = Math.min(tile, Math.ceil(Math.max(l, r) - 0.5))
      let u = a.u - 0.5 + (start + 0.5 - a.x) * du - (py - a.y) * cx * k
      let v = a.v - 0.5 + (start + 0.5 - a.x) * dv + (py - a.y) * bx * k
      for (let x = start; x < end; x++, u += du, v += dv) {
        const sx = Math.max(0, Math.min(tile - 1.001, u))
        const sy = Math.max(0, Math.min(tile - 1.001, v))
        const i = (sy | 0) * tile + (sx | 0)
        const f = ((sx * 256) | 0) & 255,
          g = ((sy * 256) | 0) & 255
        const color = blend(blend(src[i], src[i + 1], f), blend(src[i + tile], src[i + tile + 1], f), g)
        if (color >>> 24) target[y * tile + x] = color
      }
    }
  }

  paint(ctx: CanvasRenderingContext2D, size: number) {
    const { target, ctx: buffer, pixels, surface } = this.output
    target.fill(0)
    for (let i = 0; i < this.faces.length; i += 3)
      this.triangle(this.faces[i], this.faces[i + 1], this.faces[i + 2])
    buffer.putImageData(pixels, 0, 0)
    ctx.drawImage(surface, -size / 2, -size, size, size)
  }
}
