import { classicFighter } from '../core/content.ts'
import type { Profile } from '../core/content.ts'

// Exaggerated pedometer scale for a single arcade round.
export const pedometer = { goal: 20_000, perUnit: 18, boost: 1.25, energy: 25 }
// Six poses take AJ from his guard to the pillow. Play those in reverse as he gets up.
// The sneeze itself (cell 9) is keyed to the exact simulation tick that emits the tissue.
export function sneezeCel(frame: number) {
  if (frame < -9) return Math.max(0, Math.floor((frame + aj.moves.slipper.start - 1) / 2))
  if (frame < 0) return 9 + Math.floor(frame / 3)
  if (frame < 6) return 9
  if (frame < 13) return 10
  if (frame < 18) return 11
  return Math.max(0, 5 - Math.floor((frame - 18) / 3))
}
export const aj: Profile = classicFighter('aj')
