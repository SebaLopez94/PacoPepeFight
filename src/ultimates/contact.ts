import type { Fighter } from '../combat/fighter.ts'
import type { Box } from '../combat/combat-types.ts'

// Coordinates shared by collisions, debug boxes and the animated effect.
// A marked zone stays where it was aimed, even when the target dodges.
export function ultimateBox(p: Fighter, frame: number): Box | undefined {
  const { reach, active, beat } = p.moves.super
  const kind = p.profile.ultimate.kind
  const forward = (width: number, top = 120, height = 46, offset = 0) => ({
    x: p.x + (p.face > 0 ? offset : -offset - width),
    y: p.y - top,
    w: width,
    h: height,
  })
  const progress = frame / (active - 1)
  switch (kind) {
    case 'counter':
      if (!p.action?.triggered) return
      return forward(reach)
    case 'orbital':
    case 'summon': {
      const width = kind === 'orbital' ? 66 : 86
      const x = p.action?.targetX ?? p.x + p.face * (reach - width / 2)
      return {
        x: x - width / 2,
        y: p.y - (kind === 'orbital' ? 270 : 132),
        w: width,
        h: kind === 'orbital' ? 270 : 124,
      }
    }
    case 'meteor':
      return forward(reach, 235 - 145 * progress, 72)
    case 'execution':
      return forward(reach, 100, 86)
    case 'beam':
      return forward(reach, 123, 54)
    case 'vortex':
      return forward(reach, 151, 117)
    case 'environment':
      return forward(50, 53, 53, (reach - 50) * progress)
    case 'transformation':
      return forward(reach * (0.7 + (0.3 * Math.floor(frame / beat!)) / 3), 145, 108)
    default:
      return forward(reach)
  }
}
