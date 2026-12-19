import type { Fighter, Match } from './combat.ts'
import { arenas, rules as R } from './content.ts'

type Venue = (typeof arenas)[number]['image']
const crowd: Record<Venue, string[]> = {
  malpica: [
    '¡El de la silla lleva así desde el jueves!',
    '¡Se le ha caído la mandíbula y sigue bailando!',
    '¡Ese guantazo ha entrao a tempo!',
  ],
  bar: [
    '¡Apúntaselo al que está en el suelo!',
    '¡El que pierda paga las dos!',
    '¿Pero no erais amigos?',
  ],
  islantilla: [
    '¡Ya tiene sitio pa la sombrilla!',
    '¿Eso lo cubre la Cruz Roja?',
    '¡El del chiringuito está grabando!',
  ],
  colombinas: [
    '¡El de la tómbola se ha callao!',
    '¡Otro viaje sin ficha!',
    '¡Y decían que mareaba la noria!',
  ],
}
const excuses: Record<string, string> = {
  fede: '¡La puta madre, justo ahora miraba la piba!',
  churumbel: 'Yo he contao hasta diez. ¿No se ganaba así?',
  aj: '¿Me mandas el vídeo? Es pa la mutua.',
  coca: '¿Ya ha empezao? Estaba en el inventario.',
  seba: 'No he perdido. Hasta que no venda, no he perdido.',
  pilar: 'El golpe está bien, pero te falta justificarlo.',
  lazaro: 'Le he dao a esquivar. Se me ha abierto el check-in.',
  juan: '¡COMPI, AHORA QUE HE SOLTAO EL PLATO!',
  emilio: 'Estaba esperando a que entrara el bombo.',
  paco: 'Espera, que tengo el mando del garaje.',
}
const heckles: Record<string, string> = {
  fede: '¡Ponelo a velocidad doble!',
  churumbel: '¡Y con un dedo!',
  aj: '¡Eso se pega!',
  coca: '¡Se ha levantao de la silla!',
  seba: '¡Ha doblado la inversión!',
  pilar: '¡Y entra en el examen!',
  lazaro: '¡Sin facturar!',
  juan: '¡Y sin soltar el pan!',
  emilio: '¡Pide licencia de obra!',
  paco: '¡Pues sí que funciona!',
}
const blocks: Record<string, string> = {
  fede: '¡Bloqueado hasta en Tinder!',
  churumbel: '¡Me has rayao el anillo!',
  aj: '¡Estoy de baja!',
  coca: '¡Escudo de sombrilla!',
  seba: '¡Riesgo diversificado!',
  pilar: '¡Turno de palabra!',
  lazaro: '¡Puerta de embarque cerrada!',
  juan: '¡Por aquí no se moja!',
  emilio: '¡Calle cortada por obras!',
  paco: '¡Funciona el airbag!',
}
export function blockLine(p: Fighter) {
  return 'Bloqueo · ' + (blocks[p.profile.id] ?? '¡Por ahí no!')
}

export function side(m: Match, i: number) {
  return i === 1 && m.mode === 'cpu' ? 'CPU' : 'J' + (i + 1)
}

export function comboLine(p: Fighter, hits: number) {
  if (hits >= 5) return '¡Que mañana trabaja!'
  return heckles[p.profile.id] ?? '¡Vaya repaso!'
}

export function roundLine(m: Match, venue: Venue) {
  if (m.winner < 0)
    return m.clock ? '¡Que se levante el que ha ganao!' : 'Pues a medias, como la cuenta.'
  if (m.clock === 0) return '¡Ha pitao justo cuando iba a ganar!'
  const hp = m.players[m.winner].hp
  if (hp === R.life) return '¡Perfecto! Ni se ha despeinao.'
  if (hp <= R.life / 10) return '¡Le soplas y empatan!'
  return crowd[venue][(m.round - 1) % crowd[venue].length]
}

export function loserLine(m: Match) {
  const loser = m.players[1 - m.winner]
  if (loser.profile.id === 'juan' && !loser.angry)
    return m.fighters[0].id === m.fighters[1].id
      ? 'Los dos señalan la misma croqueta.'
      : 'Mira el plato. Luego mira al árbitro.'
  if (m.fighters[0].id === m.fighters[1].id) return 'Si ese soy yo, he ganao yo también.'
  return excuses[loser.profile.id] ?? 'Es que este mando va regular.'
}

// Keep a combo legible after hitstun ends. This never extends the input window.
export class ComboReadout {
  hits = 0
  until = 0
  signature = false
  update(p: Fighter, tick: number) {
    if (p.combo > 1) {
      this.hits = p.combo
      this.signature = p.signatureTime > 0
      this.until = tick + 60
    } else if (p.combo === 1 || tick >= this.until || (this.signature && !p.signatureTime)) {
      this.hits = 0
    }
  }
}
