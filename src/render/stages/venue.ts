import type { Match } from '../../combat/combat.ts'
import { arenas, clamp, rules } from '../../core/content.ts'

type Pen = CanvasRenderingContext2D
type Stage = (typeof arenas)[number]['image']
const paper = ['#ff7499', '#77edff', '#ffd451', '#83ffa1']
export const transitionTicks = 5 * rules.hz

function lightPool(c: Pen, x: number, y: number, r: number, color: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, color)
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

// Only visuals live here. The round, stage art and local effects options
// never change movement, collision geometry or the rollback state.
export class Venue {
  private mix = 0
  private pulse = 0
  private source = 320
  private round = 0
  private lastTick = 0
  private incoming?: HTMLCanvasElement

  get light() {
    return this.mix * this.mix * (3 - 2 * this.mix)
  }

  // Change the sky first, then the crowd, then the reflections. Keep only a
  // soft band of overlapping art so two different crowds never fill the frame.
  paint(c: Pen, base: HTMLImageElement, late: HTMLImageElement, stage: Stage, mix: number) {
    const wide = c.canvas.width > 1280
    const x = wide ? -320 : 0,
      w = wide ? 1280 : 640
    c.drawImage(mix === 1 ? late : base, x, 0, w, 360)
    if (mix === 0 || mix === 1) return
    const layer = (this.incoming ??= document.createElement('canvas'))
    if (layer.width !== c.canvas.width) layer.width = c.canvas.width
    if (layer.height !== 720) layer.height = 720
    const p = layer.getContext('2d')!
    const left = (1280 - layer.width) / 2
    const edge = 520 * mix - 80
    p.setTransform(2, 0, 0, 2, -left, 0)
    p.globalCompositeOperation = 'source-over'
    p.drawImage(late, x, 0, w, 360)
    p.globalCompositeOperation = 'destination-in'
    const mask = p.createLinearGradient(0, edge - 100, 0, edge + 100)
    mask.addColorStop(0, '#000')
    mask.addColorStop(0.1, '#000')
    mask.addColorStop(0.28, '#000e')
    mask.addColorStop(0.72, '#0002')
    mask.addColorStop(0.9, '#0000')
    mask.addColorStop(1, '#0000')
    p.fillStyle = mask
    p.fillRect(left / 2, 0, layer.width / 2, 360)
    c.drawImage(layer, left / 2, 0, layer.width / 2, 360)
    c.save()
    const haze = c.createLinearGradient(0, edge - 138, 0, edge + 138)
    const tint = stage === 'islantilla' ? '#ff874b' : stage === 'malpica' ? '#944791' : '#1c1749'
    haze.addColorStop(0, tint + '00')
    haze.addColorStop(0.5, tint + '60')
    haze.addColorStop(1, tint + '00')
    c.globalAlpha = Math.sin(mix * Math.PI)
    c.fillStyle = haze
    c.fillRect(left / 2, 0, layer.width / 2, 360)
    c.restore()
  }

  confirm(m: Match) {
    for (const e of m.events) {
      if (e.kind === 'signature' || e.kind === 'super' || (e.kind === 'land' && e.attack)) {
        this.pulse = 1
        this.source = e.x
      }
    }
  }

  update(m: Match, dt: number) {
    if (m.round !== this.round) {
      this.round = m.round
      this.lastTick = m.tick
      this.pulse = 0
    }
    const practice = m.mode === 'training'
    const late = practice
      ? m.tick % 2400 >= 1200
      : m.round > 1 || Math.min(m.players[0].hp, m.players[1].hp) <= rules.life / 2
    // A soft dissolve at low health. Use active play time in training so
    // pausing or scrubbing a replay cannot skip the entire transition.
    const delta = practice ? clamp(m.tick - this.lastTick, 0, 3) : dt
    this.lastTick = m.tick
    this.mix = clamp(this.mix + (late ? delta : -delta) / transitionTicks, 0, 1)
    this.pulse = Math.max(0, this.pulse - dt / 56)
    return this.light
  }

  draw(c: Pen, stage: Stage, time: number, mix: number, flashes: boolean) {
    const width = c.canvas.width / 2
    const left = (640 - width) / 2
    const power = this.pulse
    const surge = Math.sin(Math.PI * power) * power
    if (!power && !mix) return
    c.save()
    if (stage === 'bar') {
      // Rain in the alley and splashes on the flagstones.
      c.fillStyle = '#b7e5ff'
      c.globalAlpha = mix * 0.42
      for (let i = 0; i < (58 * width) / 640; i++) {
        const y = (time * 0.17 + i * 119) % 303
        const x = left + ((i * 193 + width - y * 0.2) % width)
        c.fillRect(Math.round(x), Math.round(y), 1, 4 + (i % 4))
      }
      for (let i = 0; i < (14 * width) / 640; i++) {
        const phase = (time / 720 + i * 0.27) % 1
        const x = left + ((i * 177) % width),
          y = 278 + ((i * 29) % 40)
        c.globalAlpha = mix * (1 - phase) * 0.7
        c.fillRect(x - 9 * phase, y, 18 * phase, 1)
      }
      if (flashes && power) {
        c.globalAlpha = 0.68 * surge
        lightPool(c, 275, 68, 43, '#ffe05e')
        lightPool(c, 419, 178, 58, '#ffb537')
        c.save()
        c.translate(419, 287)
        c.scale(1, 0.22)
        lightPool(c, 0, 0, 83, '#ffac34')
        c.restore()
      }
    } else if (stage === 'islantilla') {
      c.fillStyle = '#fff9ab'
      for (let i = 0; i < 20; i++) {
        c.globalAlpha = mix * (0.42 + 0.3 * Math.cos(i + time / 270))
        c.fillRect(
          (width > 640 ? 380 : 405) + Math.sin(i * 31 + time / 430) * (7 + i * 0.55),
          173 + i * 1.63,
          3 + (i % 6),
          1,
        )
      }
      // A breaker rolls along the shore on throws and large impacts.
      if (power) {
        c.globalAlpha = Math.sin(power * Math.PI) * 0.78
        c.fillStyle = '#fffad9'
        for (let x = 162; x < 472; x += 4) {
          if ((x > 169 && x < 237) || (x > 385 && x < 414)) continue
          const y = 207 + 13 * (1 - power) + Math.sin(x * 0.066 + time / 144) * 3
          c.fillRect(x, Math.round(y), 4, 2 + (x % 3))
        }
      }
    } else if (stage === 'colombinas') {
      c.globalAlpha = Math.max(0.48 * mix, surge)
      for (let i = 0; i < (50 * width) / 640; i++) {
        const y = (time * 0.058 + i * 107) % 274
        const x = left + ((i * 249 + width + 10 * Math.sin(y * 0.077 + i)) % width)
        c.fillStyle = paper[i % 4]
        c.fillRect(Math.round(x), Math.round(y), Math.cos(i + time / 135) > 0 ? 4 : 2, 2)
      }
    } else {
      c.globalAlpha = mix * 0.57
      c.fillStyle = '#ffe888'
      for (let i = 0; i < (32 * width) / 640; i++) {
        const y = 243 - ((time * 0.014 + i * 53) % 210)
        c.fillRect(left + ((i * 179 + time * 0.009) % width), y, 2, 2)
      }
      if (power && flashes) {
        c.globalAlpha = surge * 0.62 * (1 - mix)
        lightPool(c, 206, 29, 52, '#9bff32')
        lightPool(c, 469, 31, 52, '#ff52be')
      }
    }
    // Venue-specific debris flies from the impact, behind the fighters.
    if (power) {
      const t = 1 - power
      c.globalAlpha = power
      for (let j = 0; j < 20; j++) {
        const x = this.source + (j % 2 ? 1 : -1) * t * (55 + ((j * 43) % 137))
        const y = 306 - t * (120 + ((j * 37) % 140)) + 210 * t * t
        if (y > 313) continue
        c.fillStyle =
          stage === 'colombinas'
            ? paper[j % 4]
            : stage === 'islantilla'
              ? '#ffeb99'
              : stage === 'bar'
                ? '#ffc278'
                : '#a3ff95'
        c.fillRect(Math.round(x), Math.round(y), 2 + (j % 3), 2)
      }
    }
    c.restore()
  }
}
