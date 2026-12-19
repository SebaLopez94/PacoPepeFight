import { moves } from './content.ts'
import type { Profile } from './content.ts'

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
export const aj: Profile = {
  id: 'aj',
  name: 'AJ',
  title: 'Andrés · El remoto',
  portrait: 'ajPortrait',
  colors: ['aj', 'ajPurple'],
  rows: 8,
  intro: 'Me he hecho 20.000 pasos, pero para ir al bar hay que coger el coche.',
  win: '¿Revancha? Uf, hoy no. Te abro un hueco en marzo.',
  passive: 'Andar sí, quedar no',
  description: 'A los 20.000 pasos gana un 25 % de velocidad y 25 de energía.',
  ability: 'steps',
  taunts: [
    'Me he hecho 20.000 pasos\npor no cruzarme contigo.',
    'Tengo 37,2. Si me pasa algo,\nbórrame el historial.',
    '¿Habéis cancelado el plan?\nPues ya me noto mejor.',
    'Esta pelea se podía haber\nresuelto por correo.',
    'Me han dado el alta.\nVoy a pedir segunda opinión.',
    'A las ocho me viene fatal.\n¿Y si no quedamos nunca?',
  ],
  moves: {
    ...moves,
    jab: { ...moves.jab, name: 'Tos de cortesía', power: 42, start: 3 },
    punch: { ...moves.punch, name: '¡Tápate, Andrés!', power: 98, reach: 84 },
    kick: { ...moves.kick, name: 'A por pañuelos', start: 5, power: 60 },
    heavy: { ...moves.heavy, name: 'Patada en teletrabajo', reach: 101, power: 127 },
    grab: { ...moves.grab, name: 'Te pego el resfriado', stun: 39, power: 107 },
    slipper: {
      ...moves.slipper,
      name: '¡Acércate, que es alergia!',
      pose: 'sneeze',
      start: 22,
      active: 12,
      power: 75,
      stun: 19,
      recovery: 22,
      push: 4,
    },
    ram: {
      ...moves.ram,
      name: '20.000 pasos hasta la farmacia',
      pose: 'stride',
      start: 7,
      active: 20,
      advance: 9,
      reach: 68,
      power: 105,
      recovery: 21,
    },
    upper: {
      ...moves.upper,
      name: '¡Me ha subido a 37!',
      start: 5,
      active: 11,
      reach: 61,
      power: 117,
      recovery: 26,
      push: 5,
    },
    super: {
      ...moves.super,
      name: 'Solo de baja médica',
      pose: 'solo',
      start: 10,
      active: 50,
      beat: 10,
      reach: 183,
      advance: 0,
      stun: 19,
      power: 48,
      finisher: 154,
      push: 0.35,
      recovery: 32,
    },
    taunt: { ...moves.taunt, name: 'Dejado en visto', pose: 'phone' },
  },
}
