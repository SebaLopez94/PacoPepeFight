// Pack original drawings, without stretching individual limbs. The chroma key
// makes it possible to register silhouettes even when the grid gutters vary.
const sharp = require('sharp')
const size = 224
const heights = [187, 194, 198, 187, 171, 205, 190, 195, 185, 189]

function extract(pixels, w, h) {
  const count = w * h
  const queue = new Int32Array(count)
  const labels = new Int32Array(count)
  const actors = []
  let serial = 0
  for (let i = 0; i < count; i++) {
    const j = i * 4
    const violet = Math.min(pixels[j], pixels[j + 2]) - pixels[j + 1]
    // The purple tracksuit and pink tablet also contain magenta. Only
    // discard the softer fringe where it borders the bright backing.
    if (violet > 218 || pixels[j + 3] < 100) labels[i] = -1
    else if (violet > 78) labels[i] = -2
  }
  // Keep small islands for registration. Once each drawing has a stable
  // bounding box we can distinguish the key from the costume it belongs to.
  for (let i = 0; i < count; i++) {
    if (labels[i] !== -1) continue
    labels[i] = -3
    queue[0] = i
    let end = 1
    for (let n = 0; n < end; n++) {
      const p = queue[n]
      for (const next of [p - w, p + w, p - 1, p + 1]) {
        if (labels[next] !== -1) continue
        labels[next] = -3
        queue[end++] = next
      }
    }
    // The white coat has large, very saturated reflections, but unlike
    // the background few of their pixels match the pure chroma key.
    if (end < 256) {
      let pure = 0
      for (let n = 0; n < end; n++) {
        const j = queue[n] * 4
        if (Math.min(pixels[j], pixels[j + 2]) - pixels[j + 1] > 235) pure++
      }
      if (end < 64 || pure * 3 < end) for (let n = 0; n < end; n++) labels[queue[n]] = 0
    }
  }
  for (let i = 0; i < count; i++) {
    if (labels[i] !== -2) continue
    labels[i] =
      labels[i - w] === -3 || labels[i + w] === -3 || labels[i - 1] === -3 || labels[i + 1] === -3
        ? -1
        : 0
  }
  for (let i = 0; i < count; i++) {
    if (labels[i]) continue
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0
    queue[0] = i
    labels[i] = ++serial
    let end = 1
    for (let n = 0; n < end; n++) {
      const p = queue[n],
        x = p % w,
        y = Math.floor(p / w)
      x0 = Math.min(x, x0)
      x1 = Math.max(x, x1)
      y0 = Math.min(y, y0)
      y1 = Math.max(y, y1)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const next = p + dy * w + dx
          if (x + dx < 0 || x + dx >= w || labels[next] !== 0) continue
          labels[next] = serial
          queue[end++] = next
        }
    }
    if (end > count / 1100) actors.push({ x0, x1, y0, y1, serial, area: end })
  }
  actors.sort((a, b) => b.area - a.area)
  const main = actors.slice(0, 25).sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)
  const ordered = []
  for (let i = 0; i < main.length; i += 5)
    ordered.push(...main.slice(i, i + 5).sort((a, b) => a.x0 + a.x1 - b.x0 - b.x1))
  return { ordered, labels }
}

// Work on the source pixels, before resizing or recolouring. A small gap
// between two fingers can be just one background pixel plus a soft rim.
function cleanKey(rgba, width, id, frame) {
  const coat = id === 'paco'
  const transitionOrGrab = frame >= 35
  const stride = width * 4
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2]
    const key = Math.min(r, b) - g
    if (key < 38) continue
    if (coat && key > 50) {
      // Return the reflected magenta on the lab coat to a cool fabric
      // shadow without cutting holes in the hem or the white sleeves.
      const shade = Math.round((r + g * 2 + b) / 4)
      rgba[i] = shade + 10
      rgba[i + 1] = Math.max(0, shade - 6)
      rgba[i + 2] = Math.min(255, shade + 32)
    } else if (transitionOrGrab && id === 'churumbel' && i >= 0.41 * rgba.length) {
      // The gold stripe also picks up warm magenta reflections.
      if (b > r * 0.86 && b > g * 2) {
        rgba[i] = Math.round(r * 0.5)
        rgba[i + 2] = Math.round(b * 0.78)
      } else if (key > 150) rgba[i + 2] = g + 35
    } else if (transitionOrGrab && id === 'emilio' && i < rgba.length * 0.18 && key > 135) {
      // The highlights in Emilio's curls are part of his hair.
      rgba[i] = Math.round(r * 0.63)
      rgba[i + 2] = Math.round(b * 0.55)
    } else if (transitionOrGrab && id === 'pilar' && key > 150 && r > b) {
      // Match the pink case on the regular poses.
      rgba[i + 1] = Math.round(r * 0.52)
      rgba[i + 2] = Math.round(r * 0.83)
    } else if (key > 150 && g < 55 && Math.abs(r - b) < 60) {
      rgba[i + 3] = 0
    }
  }
  // The key leaves a violet cast on the antialiased black outline. Only
  // subtract the common red/blue excess touching transparency.
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2]
    const spill = Math.min(r, b) - g - 15
    if (spill <= 0 || Math.abs(r - b) > 68) continue
    const alpha = i + 3
    const inner =
      i % stride !== 0 &&
      (i + 4) % stride !== 0 &&
      rgba[alpha - 4] &&
      rgba[alpha + 4] &&
      rgba[alpha - stride] &&
      rgba[alpha + stride]
    if (inner) continue
    rgba[i] -= spill
    rgba[i + 2] -= spill
  }
}

const proportions = [
  1, 0.99, 0.98, 0.83, 1, 1.02, 1.02, 1.01, 0.99, 1.02, 0.71, 0.91, 1.11, 0.75, 0.79, 1, 1.02, 1.01,
  0.98, 0.87, 0.99, 0.99, 0.83, 1.06, 0.78, 0.68, 0.68, 0.59, 0.78, 0.79, 0.97, 0.92, 0.78, 1, 1, 1,
  1.01, 0.97, 0.91, 0.98, 0.94, 0.77, 1.1, 0.73, 0.91,
]
async function sheet(id, folder = 'shared') {
  const { data, info } = await sharp(`art/${folder}/arcade-${id}.png`)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { ordered, labels } = extract(data, info.width, info.height)
  if (ordered.length !== 25) throw Error(id + ' has ' + ordered.length + ' poses')
  return ordered.map((part) => ({ part, labels, info, data }))
}
module.exports = async function arcade(recolor) {
  const { roster } = await import('../src/ui/roster.ts')
  const extras = await Promise.all([0, 1, 2, 3].map((i) => sheet('extra' + i)))
  const transitions = await Promise.all([0, 1].map((i) => sheet('ease' + i)))
  const throws = await Promise.all([0, 1].map((i) => sheet('grip' + i)))
  for (const [index, profile] of roster.entries()) {
    const id = profile.id
    const ordered = await sheet(id, 'fighters/' + id)
    const half = Math.floor(index / 5),
      start = (index % 5) * 5
    for (const k of [half, half + 2]) ordered.push(...extras[k].slice(start, start + 5))
    ordered.push(...transitions[half].slice(start, start + 5))
    ordered.push(...throws[half].slice(start, start + 5))
    const rows = ordered.length / 5
    // Juan uses palms for both buttons. Omit the kicks and the extra arm
    // in the last drawing. Use the clean double strike for that beat.
    if (id === 'juan') {
      ordered[27] = ordered[26]
      ordered[29] = ordered[28]
      ordered[34] = ordered[33]
      ordered[37] = ordered[35]
    }
    const layers = []
    for (const [n, { part, data, info, labels }] of ordered.entries()) {
      const { x0, y0, x1, y1, serial } = part
      const w = x1 - x0 + 1,
        h = y1 - y0 + 1
      const rgba = Buffer.alloc(w * h * 4)
      let support = 0,
        contacts = 0
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const j = (y + y0) * info.width + x + x0
          if (labels[j] !== serial) continue
          const src = j * 4,
            dst = (y * w + x) * 4
          if (y >= h - 10) {
            support += x
            contacts++
          }
          rgba[dst] = data[src]
          rgba[dst + 1] = data[src + 1]
          rgba[dst + 2] = data[src + 2]
          rgba[dst + 3] = 255
        }
      cleanKey(rgba, w, id, n)
      const ratio = id === 'juan' && n === 27 ? proportions[26] : proportions[n]
      const scale = Math.min(219 / w, 221 / h, (heights[index] * ratio) / h)
      const width = Math.round(w * scale),
        height = Math.round(h * scale)
      const leg = ((n >= 5 && n < 10) || n === 36) && id !== 'juan'
      const feet = leg ? support / contacts : w * 0.5
      const center = leg ? 74 : 112
      const left = Math.round(Math.max(2, Math.min(size - 2 - width, center - feet * scale)))
      const raw = { width, height, channels: 4 }
      const scaled = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
        .resize(width, height, { fit: 'fill' })
        .raw()
        .toBuffer()
      for (let alt = 0; alt < 2; alt++) {
        if (alt) recolor(scaled, raw, id, [[width * 0.54, 20]])
        layers.push({
          input: Buffer.from(scaled),
          raw,
          left: (n % 5) * size + left,
          top: (Math.floor(n / 5) + 1 + alt * rows) * size - height,
        })
      }
    }
    await sharp({
      create: { width: size * 5, height: size * rows * 2, channels: 4, background: '#00000000' },
    })
      .composite(layers)
      .webp({ quality: 94, alphaQuality: 100, effort: 5 })
      .toFile(`assets/fighters/${id}/arcade_${id}.webp`)
  }
}
