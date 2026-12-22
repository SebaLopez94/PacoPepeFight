import type { Profile } from '../core/content.ts'
import { palette } from '../core/content.ts'
import { previewAtlas } from '../animation/atlas.ts'
import { drawStance } from '../animation/stance.ts'

type Preview = {
  fighter: Profile
  key: string
  player: number
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  lastImage?: HTMLImageElement
}

// Read the DOM once per selection change. Sheets can finish decoding later.
export class FighterPreviews {
  private entries: Preview[] = []
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  bind(screen: HTMLElement, picks: Profile[]) {
    this.entries = Array.from(screen.querySelectorAll<HTMLCanvasElement>('canvas.sprite'), (canvas) => {
      const player = Number(canvas.dataset.player)
      return {
        canvas,
        player,
        context: canvas.getContext('2d')!,
        fighter: picks[player],
        key: palette(picks, player),
      }
    })
  }
  clear() {
    this.entries = []
  }
  draw(images: Record<string, HTMLImageElement>, now: number) {
    const reduced = this.motion.matches
    for (const entry of this.entries) {
      const { canvas, context: c, player, fighter, key } = entry
      const image = images[key]
      const portrait = images[fighter.portrait]
      const source = image ?? portrait
      if (reduced && entry.lastImage === source) continue
      entry.lastImage = reduced ? source : undefined
      c.setTransform(1, 0, 0, 1, canvas.width / 2, canvas.height)
      c.clearRect(-canvas.width / 2, -canvas.height, canvas.width, canvas.height)
      const seconds = reduced ? 0 : now / 1000
      if (fighter.sprites) previewAtlas(c, image, portrait, fighter.sprites, canvas.width, seconds)
      else if (image) drawStance(c, image, fighter.rig, 'idle', canvas.width, seconds, player)
      else c.drawImage(portrait, -canvas.width / 2, -canvas.height, canvas.width, canvas.height)
      if (!canvas.classList.contains('animated')) canvas.classList.add('animated')
    }
  }
}
