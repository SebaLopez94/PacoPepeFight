import { rules as R } from '../core/content.ts'
import type { Page } from './menu.ts'

export function viewport(width: number, height: number, touch: boolean, page: Page) {
  const portrait = touch && width < height
  const menu = portrait && page !== 'fight'
  // Use the full screen for the ring. Landscape controls no longer shrink it.
  const wideFight = touch && !portrait && page === 'fight'
  const scale = menu ? Math.min(width / 680, height / 1080) : Math.min(width / 1280, height / 720)
  if (!scale) return
  const extra = height - 720 * scale
  const top = portrait ? Math.max(0, extra - 240) * 0.36 : Math.max(0, extra - 156) / 2
  // Extra backing pixels per side. The artwork spans at most twice the arena.
  // Select panoramic art for camera movement even at 16:9.
  const needed = menu || scale === width / 1280 ? 0 : Math.ceil(width / (2 * scale)) - R.width
  const wing = Math.min(R.width, Math.max(wideFight ? 2 : 0, needed))
  return { scale, top, portrait, menu, wing }
}
