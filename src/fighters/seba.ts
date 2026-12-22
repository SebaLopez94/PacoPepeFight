import { classicFighter } from '../core/content.ts'
import type { Profile } from '../core/content.ts'

// Each connected hit compounds the next one, on top of normal combo scaling.
export const interest = (hits: number) => 1.05 ** Math.min(hits, 5)

export const sideB = {
  name: '¡Cara B, tirada de diez!',
  slow: 3.2,
  fast: 8.6,
  leadIn: 18,
}
export const seba: Profile = classicFighter('seba')
