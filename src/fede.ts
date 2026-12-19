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
  intro: 'Dale, boludo, que le dije a una piba que ya estaba llegando.',
  win: '¡Viste, papá! Le dije que duraba tres asaltos y cumplí.',
  passive: 'Puro chamuyo',
  ability: 'chamuyo',
  description: 'Gana 12 de energía si termina de provocar cerca del rival sin que lo interrumpan.',
  taunts: [
    '¡Pegá, hijo de puta!\n¡Que parezca que me defendí!',
    '«Morocha, te comería toda».\n«¿Y con qué dientes, Fede?»',
    '¿Qué hacés tan lejos, boludo?\n¿Me vas a pegar por Bizum?',
    'Me dijo «decime una cochinada».\n«Anoche dormí con tu vieja».',
    '¡La concha de tu madre!\n¡Me despeinaste el único rulo!',
    'La piba me pidió un polvo rápido.\nMe sobró tiempo, papá.',
  ],
  moves: {
    jab: { ...moves.jab, name: '¡Che, boludo!' },
    punch: { ...moves.punch, name: '¡Cerrá el orto!', power: 96 },
    kick: { ...moves.kick, name: 'Caño sin vaselina' },
    heavy: { ...moves.heavy, name: '¡Fui a la pelota, juez!', power: 129 },
    grab: { ...moves.grab, name: 'Vení, bombón', pose: 'chat', power: 108 },
    slipper: { ...moves.slipper, name: '¡Chupá la bombilla!', pose: 'mate', start: 15, power: 72, speed: 5.8 },
    ram: { ...moves.ram, name: '¡Probá mi chorizo!', pose: 'asado', start: 12, advance: 6, reach: 86, power: 106 },
    upper: { ...moves.upper, name: '¡Sentate en el Obelisco!', start: 7, power: 116 },
    super: {
      ...moves.super, name: 'Audio de 47 minutos', pose: 'monologue',
      start: 11, active: 48, beat: 12, advance: 0, reach: 151,
      power: 50, finisher: 159, stun: 18, push: 0.45,
    },
    taunt: { ...moves.taunt, name: '¿Peleamos o chapamos?', pose: 'wink' },
  },
}
