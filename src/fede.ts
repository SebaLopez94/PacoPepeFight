import { moves } from './content.ts'
import type { Profile } from './content.ts'

export const chamuyo = { energy: 12, reach: 155 }
export const fede: Profile = {
  id: 'fede',
  name: 'Fede',
  title: 'El 10 del chamuyo',
  portrait: 'fedePortrait',
  colors: ['fede', 'fedeViolet'],
  rows: 8,
  intro: 'Che, ¿hay tiempo extra? Es que te quería contar una cosita.',
  win: '¿Ya terminó? Pará, que te estaba poniendo en contexto.',
  passive: 'Puro chamuyo',
  ability: 'chamuyo',
  description: 'Gana 12 de energía si termina de provocar cerca del rival sin que lo interrumpan.',
  taunts: [
    'Me dijo «hablame sucio».\nLe conté cómo quedó la parrilla.',
    'Me dio su número, boludo.\nEl del pedido. Era la moza.',
    'Le mandé un audio cortito.\nMe contestó por capítulos.',
    'Me pidió un tiempo.\nLe di dos de cuarenta y cinco.',
    'Me dijo que había química.\nEra el alcohol de prender el fuego.',
    'Pará, ¿vos le ponés kétchup al asado?\nAhora sí nos vamos a las manos.',
  ],
  moves: {
    jab: { ...moves.jab, name: 'Che, una cosita' },
    punch: { ...moves.punch, name: '¡Qué mirás, bobo!', power: 96 },
    kick: { ...moves.kick, name: 'Caño de potrero' },
    heavy: { ...moves.heavy, name: '¡Era toda pelota!', power: 129 },
    grab: { ...moves.grab, name: 'Vení, te explico', pose: 'chat', power: 108 },
    slipper: { ...moves.slipper, name: '¡Tomá mate!', pose: 'mate', start: 15, power: 72, speed: 5.8 },
    ram: { ...moves.ram, name: '¡Sale el asadito!', pose: 'asado', start: 12, advance: 6, reach: 86, power: 106 },
    upper: { ...moves.upper, name: '¡Al Obelisco!', start: 7, power: 116 },
    super: {
      ...moves.super, name: 'Te la hago corta', pose: 'monologue',
      start: 11, active: 48, beat: 12, advance: 0, reach: 151,
      power: 50, finisher: 159, stun: 18, push: 0.45,
    },
    taunt: { ...moves.taunt, name: '¿Venís siempre acá?', pose: 'wink' },
  },
}
