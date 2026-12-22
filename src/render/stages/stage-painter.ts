import { Venue } from './venue.ts'
import { scenery, Street } from './street.ts'
import { coast } from './islantilla.ts'
import { colombinas } from './colombinas.ts'
import { rules as R } from '../../core/content.ts'
import type { GameStage } from '../../packs/pack-schema.ts'
import type { Match } from '../../combat/combat.ts'
import type { CanvasPainter } from '../canvas-painter.ts'

type StageView = {
  readonly arena: GameStage
  readonly width: number
  readonly left: number
  readonly flashes: boolean
  readonly reducedMotion: Pick<MediaQueryList, 'matches'>
  readonly debug: boolean
}

export class StagePainter {
  private readonly paint: CanvasPainter
  private venue = new Venue()
  private street = new Street()
  private sceneTime = 0
  private shade?: CanvasGradient

  constructor(paint: CanvasPainter) {
    this.paint = paint
  }
  get light() {
    return this.venue.light
  }
  confirm(m: Match) {
    this.venue.confirm(m)
  }
  results(view: StageView) {
    this.backdrop(view, this.sceneTime, true, this.light)
  }
  backdrop(view: StageView, time: number, showArena: boolean, mix = 0) {
    const { c, art } = this.paint
    const { width, left } = view
    const arena = showArena ? view.arena : undefined
    const key = (arena ? arena.image : 'cover') + (left ? 'Wide' : '')
    if (arena) this.venue.paint(c, art[key], art[key + 'Late'], arena.image, mix)
    else c.drawImage(art[key], left ? -320 : 0, 0, left ? 1280 : 640, R.height)
    if (view.reducedMotion.matches) return
    if (arena && arena.event) {
      const { height, period, width: eventWidth } = arena.event
      const img = art[arena.image + '_event']
      const x = left - eventWidth + ((width + eventWidth) * ((time / 1000) % period)) / period
      c.drawImage(img, x, height, eventWidth, (eventWidth * img.naturalHeight) / img.naturalWidth)
    }
    if (arena && arena.ambient === false) return
    if (arena) scenery(c, arena.image, time)
    if (arena && arena.image === 'malpica') {
      if (view.flashes && mix < 1) {
        c.save()
        c.globalAlpha = 1 - mix
        c.globalCompositeOperation = 'lighter'
        for (const side of [-1, 1]) {
          const x = side < 0 ? 206 : 469
          const y = side < 0 ? 28 : 32
          const color = side < 0 ? '#99ff38' : '#ff39e6'
          this.paint.glow(x, y, 15 + 5 * Math.cos(time / 68), color + '88')
          c.fillStyle = color + '45'
          const end = x + side * (106 + 100 * Math.sin(time / 730 + side))
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(end, 0)
          c.lineTo(end + 16, 0)
          c.fill()
        }
        c.restore()
      }
      return
    }
    if (arena && arena.image === 'islantilla') {
      coast(c, time, width)
      return
    }
    if (arena && arena.image === 'colombinas') {
      colombinas(c, time, view.flashes)
      return
    }
    if (arena) {
      this.paint.glow(275, 70, 19 + 3 * Math.sin(time / 167), '#fffcae99')
      c.save()
      c.globalAlpha = 1 - mix
      this.paint.glow(177, 134, 63 + 4 * Math.sin(time / 510), '#fff18b69')
      c.restore()
      this.paint.glow(401, 162, 20 + 3 * Math.sin(time / 303), '#ffe877a8')
    } else {
      this.paint.glow(403, left ? 207 : 191, 24 + 6 * Math.sin(time / 300), '#fff5898c')
      const fade = c.createLinearGradient(0, 296, 0, 360)
      fade.addColorStop(0, '#03031c00')
      fade.addColorStop(1, '#03031cdd')
      c.fillStyle = fade
      c.fillRect(left, 296, width, 64)
    }
    for (let i = 1; i <= (38 * width) / 640; i++) {
      const x = left + ((i * 239 + time * 0.009 + Math.cos(i + time / 1330) * 11) % width)
      const y = 360 - ((i * 79 + time * (0.01 + (i % 5) * 0.004)) % 360)
      if (!arena && x > 390 && y < 170) continue
      this.paint.rect(x, y, i % 3 === 0 ? 2 : 1, 1, i % 2 ? '#ff8b38bc' : '#ffe58299')
    }
  }

  fight(view: StageView, m: Match, time: number, dt: number) {
    const { c, art } = this.paint
    const { arena, width, left } = view
    const mix = this.venue.update(m, dt)
    // Keep the preview's phase on entry and exclude pauses from the local clock.
    this.sceneTime = this.sceneTime ? this.sceneTime + (dt * 1000) / R.hz : time
    this.backdrop(view, this.sceneTime, true, mix)
    if (arena.ambient !== false && !view.reducedMotion.matches)
      this.venue.draw(c, arena.image, this.sceneTime, mix, view.flashes)
    if (arena.ambient !== false && arena.image === 'malpica') {
      // Separate the fighters from the crowd without dimming the dance floor.
      if (!this.shade) {
        const shade = c.createLinearGradient(0, 76, 0, 278)
        shade.addColorStop(0, '#10082500')
        shade.addColorStop(0.52, '#10082570')
        shade.addColorStop(0.82, '#10082570')
        shade.addColorStop(1, '#10082500')
        this.shade = shade
      }
      c.fillStyle = this.shade
      c.fillRect(left, 76, width, 202)
    }
    // The street actors have their own lighting, between the crowd and the fighters.
    if (arena.ambient !== false && !view.debug && !view.reducedMotion.matches && !m.finale) {
      this.street.advance(m.phase === 'playing' && !m.freeze ? dt / R.hz : 0, m.round)
      this.street.draw(c, art.street, arena.image, mix, view.flashes)
    }
  }
}
