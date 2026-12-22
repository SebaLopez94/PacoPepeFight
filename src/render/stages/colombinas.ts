// Positions in the 640 × 360 arena. Light sequences follow the painted rim and spokes.
const tau = 2 * Math.PI
const bulbs = Array.from({ length: 144 }, (_, i) => {
  const angle = (tau * i) / 144
  return {
    x: Math.round(135 + 74 * Math.cos(angle)),
    y: Math.round(108 + 69.5 * Math.sin(angle)),
  }
})
const shells = [
  { start: 0, x: 293, y: 93, radius: 40, color: '#ff6999' },
  { start: 930, x: 365, y: 102, radius: 29, color: '#61e9ff' },
  { start: 3800, x: 333, y: 81, radius: 43, color: '#ffb338' },
  { start: 6630, x: 266, y: 99, radius: 27, color: '#60ffda' },
  { start: 6990, x: 387, y: 84, radius: 36, color: '#ff74c9' },
]
const sparks = Array.from({ length: 48 }, (_, i) => {
  const angle = (tau * i) / 48
  const speed = (i % 2 ? 0.62 : 1) * (0.95 + 0.08 * Math.cos(i * 31))
  return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed }
})
type Pen = CanvasRenderingContext2D

function firework(c: Pen, shell: (typeof shells)[number], age: number) {
  const { x, y, radius, color } = shell
  if (age < 550) {
    // The rocket leaves the far bank, behind the pier.
    for (let i = 0; i < 10; i++) {
      const t = (age - i * 18) / 550
      if (t < 0) break
      c.globalAlpha = 1 - i / 10
      c.fillStyle = i ? color : '#fffad4'
      c.fillRect(Math.round(x + 9 * (1 - t)), Math.round(y + (162 - y) * (1 - t) ** 1.4), 1, 2)
    }
    return
  }
  const t = (age - 550) / 1750
  c.globalAlpha = 0.24 * (1 - t) ** 2
  const light = c.createRadialGradient(x, y, 0, x, y, radius * 1.65)
  light.addColorStop(0, color)
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - 2 * radius, y - 2 * radius, radius * 4, radius * 4)
  for (let trail = 3; trail >= 0; trail--) {
    const u = t - trail * 0.041
    if (u < 0) continue
    const r = radius * (1 - (1 - u) ** 3)
    const drop = 23 * u * u
    c.fillStyle = !trail && t < 0.38 ? '#fff7be' : color
    c.globalAlpha = Math.min(1, (1 - t) * 1.8) / (1 + trail)
    for (let i = 0; i < sparks.length; i++) {
      if (t > 0.6 && (i + Math.floor(t * 15)) % 3 === 0) continue
      const { dx, dy } = sparks[i]
      const size = !trail && i % 2 === 0 && t < 0.7 ? 2 : 1
      c.fillRect(Math.round(x + dx * r), Math.round(y + dy * r + drop), size, size)
    }
  }
  // Broken reflections between the railings.
  c.fillStyle = color
  c.globalAlpha = 0.46 * (1 - t)
  for (let i = 0; i < 13; i++) {
    const left = Math.round(x + 12 * Math.sin(i * 35 + age / 190))
    c.fillRect(left - 4, 198 + 2.5 * i, 3 + (i % 7), 1)
  }
}

export function colombinas(c: Pen, time: number, flashes: boolean) {
  c.save()
  const tick = Math.floor(time / 65)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 144; i += 36) {
    for (let j = 0; j < 11; j++) {
      const { x, y } = bulbs[(tick + i + j) % 144]
      c.fillStyle = i % 72 ? '#17aaff' : '#ff338c'
      c.globalAlpha = (j + 1) / 16
      c.fillRect(x - 2, y - 2, 5, 5)
      c.fillStyle = '#fffcd7'
      c.fillRect(x - 1, y - 1, 3, 3)
    }
  }
  c.fillStyle = '#ffd36e'
  for (let i = 0; i < 26; i++) {
    const x = 472 + 6 * i
    const y = Math.round(144 - i * 0.5)
    c.globalAlpha = 0.2 + 0.18 * Math.sin(i * 0.7 - time / 260)
    c.fillRect(x - 2, y - 2, 5, 5)
  }
  for (let i = 0; i < 48; i++) {
    const x = 286 + (i % 4) * 27 + Math.round(5 * Math.sin(time / 435 + i * 47))
    c.globalAlpha = 0.31 + 0.3 * Math.sin(time / 314 + i)
    c.fillRect(x, 197 + ((i * 13) % 33), 2 + (i % 7), 1)
  }
  if (flashes) {
    for (const shell of shells) {
      const age = (time + 10000 - shell.start) % 10000
      if (age < 2300) firework(c, shell, age)
    }
  }
  c.restore()
}
