import { classicFighter, rules } from '../core/content.ts'
import type { Pose, Profile } from '../core/content.ts'
import type { Fighter } from '../combat/combat.ts'

export const patience = { hits: 3, duration: 7 * rules.hz }
export const outbursts = [
  '¡ME HAS TOCAO LA ÚLTIMA GAMBA,\nPEDAZO DE CABRÓN!',
  '¡EL QUE META LA MANO\nEN LA COMÍA LO MATO!',
  '¡SE ACABÓ EL JUEGO, COMPI!\n¡AHORA REPARTO YO!',
]
export const juan: Profile = classicFighter('juan')

const flurry: Pose[] = ['angrySlap', 'angryBackhand', 'angrySlap', 'doublePalm']
export function palmPose(p: Fighter, a: Fighter['action']): Pose {
  const jump = p.angry ? 'angryJump' : 'jump'
  const low = p.angry ? 'angryLow' : 'low'
  const rest = p.angry ? 'fedUp' : 'idle'
  if (!a) {
    if (p.height) return jump
    if (p.low) return low
    return rest
  }
  const move = p.moves[a.key]
  const frame = a.age - move.start
  if (a.key === 'taunt') return p.angry ? 'fedUp' : 'victory'
  const reverse = a.key === 'kick' || a.key === 'grab'
  const wind = p.angry ? 'angryWind' : reverse ? 'backWind' : 'windup'
  if (frame < 0) {
    if (a.air) return jump
    if (a.low || a.key === 'upper') return low
    if (a.key === 'ram' && frame < -4) return p.angry ? 'stalk' : 'walk'
    return wind
  }
  if (frame >= move.active + 4) {
    if (p.height) return jump
    if (a.low) return low
    if (frame < move.active + 7) return p.angry ? 'stalk' : 'guard'
    return rest
  }
  if (a.key === 'super') {
    const beat = move.beat!
    const index = Math.min(flurry.length - 1, Math.floor(frame / beat))
    return index < flurry.length - 1 && frame % beat >= 6 ? 'angryWind' : flurry[index]
  }
  if (a.air) return p.angry ? 'angryAir' : 'flying'
  if (a.low && p.angry) return 'angryLowSlap'
  if (a.key === 'upper' && p.angry) return 'angryUpper'
  if (a.low) return reverse || a.key === 'heavy' ? 'lowBackhand' : 'lowSlap'
  if (p.angry) return reverse ? 'angryBackhand' : a.key === 'heavy' ? 'doublePalm' : 'angrySlap'
  return move.pose
}
