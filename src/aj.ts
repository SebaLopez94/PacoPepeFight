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
  intro: 'He salido de la cama pa esto. Más te vale darme la baja.',
  win: 'He sudao más abriendo la puta funda del edredón.',
  passive: 'Andar sí, quedar no',
  description: 'A los 20.000 pasos gana un 25 % de velocidad y 25 de energía.',
  ability: 'steps',
  taunts: [
    'Me han mandao reposo.\nY tú tocándome los cojones.',
    'Con 37,2 te estoy dando\nla paliza de tu puta vida.',
    '¿Quedar contigo?\nAntes chupo el test del COVID.',
    'Tu hostia me ha quitado la tos.\nQué mierda de compañero eres.',
    'Me ha visto el de la mutua.\n¡Pégame bien, gilipollas!',
    'Veinte mil pasos pa no verte\ny al final te tengo que arrear.',
  ],
  moves: {
    ...moves,
    jab: { ...moves.jab, name: 'Tos de cortesía', power: 45, start: 3 },
    punch: { ...moves.punch, name: '¡Tápate, Andrés!', power: 101, reach: 84 },
    kick: { ...moves.kick, name: 'A por pañuelos', start: 5, power: 63 },
    heavy: { ...moves.heavy, name: 'Patada en teletrabajo', reach: 101, power: 130 },
    grab: { ...moves.grab, name: 'Te pego el resfriado', stun: 39, power: 107 },
    slipper: {
      ...moves.slipper,
      name: '¡Acércate, que es alergia!',
      pose: 'sneeze',
      start: 22,
      speed: 6.6,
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
      reach: 71,
      power: 112,
      recovery: 21,
    },
    upper: {
      ...moves.upper,
      name: '¡Me ha subido a 37!',
      start: 5,
      active: 11,
      reach: 64,
      power: 122,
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
