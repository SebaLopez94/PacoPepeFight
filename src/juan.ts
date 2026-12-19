import { moves, rules } from './content.ts'
import type { Pose, Profile } from './content.ts'
import type { Fighter } from './combat.ts'

export const patience = { hits: 3, duration: 7 * rules.hz }
export const outbursts = [
  '¡TE PEGO UN GUANTAZO!',
  '¡EL QUE META LA MANO\nEN LA COMÍA LO MATO!',
  '¡NO HAY JUEGO PA NADIE, COMPI!',
]
export const juan: Profile = {
  id: 'juan',
  name: 'Juan de la Palmilla',
  title: 'El de la mano abierta',
  portrait: 'juanPortrait',
  colors: ['juan', 'juanBlue'],
  rows: 10,
  intro: '…',
  win: '…',
  passive: 'Hasta aquí, compi',
  ability: 'patience',
  description:
    'Al tercer golpe recibido o al usar la definitiva, se cabrea y pega un 15 % más fuerte durante 7 s.',
  taunts: [
    outbursts[1],
    outbursts[0],
    outbursts[2],
    '¡QUE ERA PA COMPARTIR\nCONMIGO!',
    '¡EL PAN ES PA MOJAR!\n¡LA MANO NO!',
    '¡TE HE DAO CON LA IZQUIERDA!\n¡CON LA OTRA ESTOY COMIENDO!',
  ],
  moves: {
    jab: { ...moves.jab, name: 'La de avisar', pose: 'slap', reach: 62 },
    punch: { ...moves.punch, name: 'La de no avisar', pose: 'smack', reach: 82 },
    kick: { ...moves.kick, name: 'De vuelta', pose: 'backhand', reach: 70 },
    heavy: { ...moves.heavy, name: 'Con los cinco dedos', pose: 'smack', reach: 85, advance: 2 },
    grab: { ...moves.grab, name: 'A dos carrillos', pose: 'backhand', reach: 42 },
    slipper: {
      ...moves.slipper,
      name: 'La larga',
      pose: 'lunge',
      reach: 81,
      active: 10,
      advance: 6.5,
      start: 11,
      recovery: 17,
      power: 88,
    },
    ram: { ...moves.ram, name: 'Con carrerilla', pose: 'lunge', reach: 71 },
    upper: { ...moves.upper, name: 'Por debajo de la barbilla', pose: 'upper' },
    super: {
      ...moves.super,
      name: '¡No hay juego pa nadie, compi!',
      pose: 'doublePalm',
      start: 11,
      beat: 10,
      active: 40,
      power: 52,
      finisher: 172,
      reach: 91,
      advance: 6,
      push: 0.35,
    },
    taunt: { ...moves.taunt, name: 'La miradita', pose: 'victory' },
  },
}

const flurry: Pose[] = ['angrySlap', 'angryBackhand', 'angrySlap', 'doublePalm']
export function palmPose(p: Fighter, a: Fighter['action']): Pose {
  const jump = p.angry ? 'angryJump' : 'jump'
  const low = p.angry ? 'angryLow' : 'low'
  const rest = p.angry ? 'fedUp' : 'idle'
  if (!a) {
    if (p.height) return jump
    if (p.low) return low
    if (p.vx && p.dash) return p.angry ? 'stalk' : 'walk'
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
  if (frame >= move.active + 2) {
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
