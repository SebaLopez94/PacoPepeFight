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
  intro: '¿Queríais máquina? La he traído de la obra.',
  win: '¿Otra sesión? Como me pille el jefe con la pala aquí…',
  passive: 'Horas extra',
  ability: 'diesel',
  description: 'Gana 8 de energía extra al acertar con la pala, el agarre o el gancho.',
  taunts: [
    '¿Que quite el bombo?\n¡Si eso es la obra de al lao!',
    'El médico me ha quitao el tabaco.\nSe lo fuma él.',
    'Me pidieron algo comercial.\nLes hice un centro.',
    'Dejé de fumar entre tema y tema.\nAhora pincho sesiones de dos horas.',
    'He venío a levantar la pista.\n¿Dónde dejo los adoquines?',
    '¿Una de Quevedo?\nPor ahí está la salida de camiones.',
  ],
  moves: {
    jab: { ...moves.jab, name: 'Prueba, uno, dos' },
    punch: { ...moves.punch, name: 'Martillo hidráulico', power: 107 },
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
      reach: 85,
      advance: 6.4,
      power: 115,
    },
    upper: { ...moves.upper, name: 'Cucharón pa arriba', reach: 72, start: 8, power: 124 },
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
      power: 56,
      finisher: 181,
      stun: 21,
      push: 0.35,
    },
    taunt: { ...moves.taunt, name: '¿Tienes fuego?', pose: 'peace' },
  },
}
