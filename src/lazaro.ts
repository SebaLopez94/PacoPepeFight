import { moves } from './content.ts'
import type { Profile } from './content.ts'

export const travelBonus = 15
export const boarding = ['CHECK-IN', 'TURBULENCIAS', 'MALI', 'DAO', '¡BANGKOK!']
export const lowFlight = { name: '¡Tobillos low cost!', speed: 4.2, descent: 18 }
export function droneAltitude(age: number) {
  const u = Math.min(1, Math.max(0, age / lowFlight.descent))
  return 98 - 75 * u * u * (3 - 2 * u)
}
export const lazaro: Profile = {
  id: 'lazaro',
  name: 'Lázaro',
  title: 'El nómada de dos metros',
  portrait: 'lazaroPortrait',
  colors: ['lazaro', 'lazaroViolet'],
  rows: 8,
  intro: 'He pillao dos entradas para el cabaré de Bangkok. De vuelta, solo una.',
  win: 'Tu madre quería que volvieras entero. Pero en urna me salías por veinte pavos.',
  passive: 'Culo inquieto',
  description: 'Salta por encima del rival y aterriza al otro lado para ganar 15 de energía.',
  ability: 'travel',
  taunts: [
    'He cruzao medio puto mundo\npa pegarle a uno de Huelva.',
    'Le pedí a la IA un rival digno.\nMe ha dao tu dirección pa evitarla.',
    '¿Te ha dao mi rodilla?\n¡Y eso que voy en turista!',
    'He marcao «viajo con cenizas».\nTú no me hagas quedar mal.',
    'En Bangkok me conocen por mi nombre.\nA ti, por la ficha dental.',
    'Mali y Dao te dedican el bis.\nEl minuto de silencio va aparte.',
  ],
  moves: {
    ...moves,
    jab: { ...moves.jab, name: '¿Tú de quién eres?', reach: 73, power: 44 },
    punch: { ...moves.punch, name: '¡Si fuimos juntos al cole!', reach: 84, power: 94 },
    kick: { ...moves.kick, name: 'Dos metros en Ryanair', reach: 95, power: 58, start: 7 },
    heavy: { ...moves.heavy, name: 'Muay thai de Groupon', reach: 104, power: 124 },
    grab: { ...moves.grab, name: '¡Abrazo de repatriación!' },
    slipper: {
      ...moves.slipper,
      name: '¡Dron sin licencia!',
      pose: 'launch',
      speed: 5.6,
      power: 76,
      start: 14,
    },
    ram: {
      ...moves.ram,
      name: '¡Portatilazo en turista!',
      pose: 'notebook',
      reach: 72,
      advance: 7.6,
      power: 103,
    },
    upper: { ...moves.upper, name: '¡Despegue de mandíbula!', reach: 64, power: 122 },
    super: {
      ...moves.super,
      name: 'Bangkok de despedida',
      pose: 'code',
      start: 14,
      beat: 10,
      active: 10 * boarding.length,
      advance: 0,
      reach: 169,
      power: 42,
      finisher: 170,
      stun: 20,
      push: 0.35,
    },
    taunt: { ...moves.taunt, name: '¡Una foto para el grupo!', pose: 'selfie' },
  },
}
