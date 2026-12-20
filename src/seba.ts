import { moves } from './content.ts'
import type { Profile } from './content.ts'

// Each connected hit compounds the next one, on top of normal combo scaling.
export const interest = (hits: number) => 1.05 ** Math.min(hits, 5)

export const sideB = {
  name: '¡Cara B, tirada de diez!',
  slow: 3.2,
  fast: 8.6,
  leadIn: 18,
}
export const seba: Profile = {
  id: 'seba',
  name: 'Seba',
  title: 'El purista de Shimokitazawa',
  portrait: 'sebaPortrait',
  colors: ['seba', 'sebaJade'],
  rows: 10,
  intro: '¿Tú también los escuchas? Joder, pues ya son once.',
  win: 'Has durado menos que la intro. Y eso que era la versión de radio.',
  passive: 'Interés compuesto',
  description: 'Cada golpe del combo multiplica por 1,05 el daño del siguiente. Máximo 5 veces.',
  ability: 'interest',
  taunts: [
    'Tienen diez oyentes al mes.\nNueve cuentas son mías.',
    '¿Que te sabe a café?\n¡Son notas de puto albaricoque!',
    'Mi waifu tiene más fondo\nque tú. Y es un puto PNG.',
    'Yo los vi en un garaje en Tokio.\nTú los conoces por un puto reel.',
    '¿Azúcar?\nÉchale ya el cenicero, cabrón.',
    'Mi café cuesta ocho euros.\nEl S&P 500 invita, tieso.',
  ],
  moves: {
    ...moves,
    jab: { ...moves.jab, name: 'Espresso sencillo', power: 43, start: 3 },
    punch: { ...moves.punch, name: '¡Doble, sin azúcar!', reach: 87, power: 97 },
    kick: { ...moves.kick, name: 'Salto de aguja', power: 61, reach: 94 },
    heavy: { ...moves.heavy, name: '¡Fuera de mi top diez!', power: 128, reach: 102 },
    grab: { ...moves.grab, name: '¡Mi waifu, ni tocarla!', power: 110, stun: 34 },
    slipper: {
      ...moves.slipper,
      name: '¡Vinilo original!',
      pose: 'toss',
      start: 15,
      active: 10,
      recovery: 20,
      speed: 6.4,
      power: 73,
    },
    ram: {
      ...moves.ram,
      name: '¡La caja de importación!',
      pose: 'crate',
      advance: 8.5,
      reach: 76,
      power: 111,
    },
    upper: { ...moves.upper, name: '¡V60 sin declarar!', power: 120, reach: 60 },
    super: {
      ...moves.super,
      name: 'Diez oyentes al mes',
      pose: 'headphones',
      start: 14,
      active: 55,
      beat: 11,
      advance: 0,
      reach: 181,
      stun: 19,
      push: 0.3,
      power: 42,
      finisher: 150,
      recovery: 32,
    },
    taunt: { ...moves.taunt, name: 'Notas de bergamota', pose: 'sip' },
  },
}
