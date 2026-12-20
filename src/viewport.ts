import { rules as R } from './content.ts'
import type { Page } from './menu.ts'

export function viewport(width: number, height: number, touch: boolean, page: Page) {
  const portrait = touch && width < height
  const menu = portrait && page !== 'fight'
  // Keep the entire arena visible. In landscape the extra scenery on both
  // sides leaves room for thumbs. In portrait the pad sits below the canvas.
  const gutter = touch && !portrait && page === 'fight' ? Math.min(width * 0.17, 215) : 0
  const scale = menu
    ? Math.min(width / 680, height / (page === 'guide' ? 1260 : 1080))
    : Math.min((width - 2 * gutter) / 1280, height / 720)
  if (!scale) return
  const extra = height - 720 * scale
  const top = portrait ? Math.max(0, extra - 260) * 0.42 : Math.max(0, (extra - 96) / 2)
  // Extra backing pixels per side. The artwork spans at most twice the arena.
  const wing =
    menu || scale === width / 1280 ? 0 : Math.min(R.width, Math.ceil(width / (2 * scale)) - R.width)
  return { scale, top, portrait, menu, wing }
}
