import { moves } from './content.ts'
import type { Profile } from './content.ts'

// With five frames of hit stop, confirmed kicks land every 20 ticks (180 BPM).
const beat = 15
export const hydraulicBonus = 8
export const emilio: Profile = {
  id: 'emilio',
  name: 'Emilio El Palini',
  title: 'De la obra a la cabina',
  portrait: 'emilioPortrait',
  colors: ['emilio', 'emilioRed'],
  rows: 8,
  intro: 'Ponte el casco, figura. Hoy tengo la pala y el bombo en la misma tecla.',
  win: 'Te he dejao a ras de suelo. Así me ahorro la apisonadora.',
  passive: 'Horas extra',
  ability: 'diesel',
  description: 'Gana 8 de energía extra al acertar con la pala, el agarre o el gancho.',
  taunts: [
    '¿Quieres que te pinche algo?\nLa rueda del puto coche.',
    'Con esa cara de escombro\nme pides tú el contenedor.',
    '¡Sal de la zanja, gilipollas!\nQue aún no he empezao.',
    'Te voy a meter un bombo\nque lo va a notar el GPS.',
    'Tú pide otro tema, cabrón.\nYo pido otra pala.',
    'He dejao el tabaco dos veces.\nA ti te dejo aquí tirao.',
  ],
  moves: {
    jab: { ...moves.jab, name: 'Prueba, uno, dos' },
    punch: { ...moves.punch, name: 'Martillo hidráulico', power: 103 },
    kick: { ...moves.kick, name: 'Bombo a negras' },
    heavy: { ...moves.heavy, name: 'Bota con puntera' },
    grab: { ...moves.grab, name: '¡Al contenedor!', pose: 'levers', reach: 42, power: 112 },
    slipper: {
      ...moves.slipper,
      name: 'La última calá',
      pose: 'smokeRing',
      start: 16,
      speed: 5.3,
      power: 76,
    },
    ram: {
      ...moves.ram,
      name: '¡Que va la pala!',
      pose: 'levers',
      start: 12,
      reach: 80,
      advance: 6.4,
      recovery: 24,
      power: 115,
    },
    upper: { ...moves.upper, name: 'Cucharón pa arriba', reach: 72, start: 8, power: 122 },
    super: {
      ...moves.super,
      name: '¡Máquina a 180 BPM!',
      pose: 'mix',
      hitstop: 20 - beat,
      start: 12,
      beat,
      active: 4 * beat,
      advance: 0,
      reach: 168,
      power: 54,
      finisher: 181,
      stun: 21,
      push: 0.35,
    },
    taunt: { ...moves.taunt, name: '¿Tienes fuego?', pose: 'peace' },
  },
}
