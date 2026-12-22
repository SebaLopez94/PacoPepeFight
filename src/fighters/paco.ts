import { classicFighter } from '../core/content.ts'
import type { Attack, Profile } from '../core/content.ts'

export const patentBonus = 15
// The two strengths of a gadget count as one prototype.
export const prototypes: Partial<Record<Attack, string>> = {
  jab: 'ventosa',
  punch: 'ventosa',
  grab: 'ventosa',
  kick: 'zapato',
  heavy: 'zapato',
  slipper: 'tostadora',
  ram: 'aspiradora',
  upper: 'paraguas',
}
export const paco: Profile = classicFighter('paco')

// A spinning slice with a melting pat of butter and a trail of crumbs.
export function toast(c: CanvasRenderingContext2D, age: number) {
  c.save()
  for (let j = 0; j < 8; j++) {
    const d = (age * 2 + j * 9) % 30
    c.fillStyle = j % 2 ? '#f69739' : '#ffeb91'
    c.fillRect(-10 - d, Math.round(((j % 3) - 1) * 4 + (d * d) / 85), (j % 3) + 1, 2)
  }
  c.rotate(age * 0.21)
  const block = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  for (const [i, tint] of ['#271329', '#b95420', '#ffd47d'].entries()) {
    const k = 2 * i
    block(-11 + k, -9 + k, 22 - 2 * k, 21 - 2 * k, tint)
    block(-14 + k, -10 + k, 28 - 2 * k, 10 - k, tint)
    block(-10 + k, -13 + k, 20 - 2 * k, 6, tint)
  }
  block(-6, 1, 11, 5, '#df8720')
  block(-5, -4, 10, 8, '#fff757')
  block(-4, -4, 8, 2, '#fffbe6')
  c.restore()
}
