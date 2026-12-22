import type { Fighter, Match } from '../combat/combat.ts'
import { arenas, rules as R } from '../core/content.ts'

type Venue = (typeof arenas)[number]['image']
const crowd: Record<Venue, string[]> = {
  malpica: [
    '¡El de la silla lleva así desde el jueves!',
    '¡Se le ha caído la mandíbula y sigue bailando!',
    '¡El DJ pide que le deis al puto ritmo!',
  ],
  bar: [
    '¡Apúntaselo al que está en el suelo!',
    '¡Ese cabrón se ha tirao pa no pagar!',
    '¡Recoge los dientes, que van a fregar!',
  ],
  islantilla: [
    '¡Ya hay hoyo pa la puta sombrilla!',
    '¿Eso lo cubre la Cruz Roja?',
    '¡El del chiringuito está grabando!',
  ],
  colombinas: [
    '¡Mira, un muñeco de la tómbola!',
    '¡Otro viaje sin ficha, carajote!',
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
  seba: '¡Ha saltado la aguja!',
  pilar: '¡Y entra en el examen!',
  lazaro: '¡Sin facturar!',
  juan: '¡Y sin soltar el pan!',
  emilio: '¡Pide licencia de obra!',
  paco: '¡Pues sí que funciona!',
}
const blocks: Record<string, string> = {
  fede: '¡Hasta tu vieja me da like!',
  churumbel: '¡Mi anillo, carajote!',
  aj: '¡Hoy no curro, coño!',
  coca: '¡Pega más la brisa!',
  seba: '¡Eso es torrefacto!',
  pilar: '¡Turno de palabra!',
  lazaro: '¡A la cola, pringao!',
  juan: '¡NI LO HUELES, COMPI!',
  emilio: '¡Por el desvío, figura!',
  paco: '¡Vaya mierda de martillo!',
}
export function blockLine(p: Fighter) {
  if(p.profile.sprites) return p.profile.sprites.block ?? '¡Bloqueo!'
  return 'Bloqueo · ' + (blocks[p.profile.rig] ?? '¡Por ahí no!')
}

export function side(m: Match, i: number) {
  return i === 1 && m.mode === 'cpu' ? 'CPU' : 'J' + (i + 1)
}

export function comboLine(p: Fighter, hits: number) {
  if(p.profile.sprites) return p.style.name
  if (hits >= 5) return '¡Deja algo pa la autopsia!'
  return heckles[p.profile.rig] ?? '¡Vaya repaso!'
}

export function roundLine(m: Match, venue: Venue) {
  if (m.winner < 0)
    return m.clock ? '¡Que se levante el que ha ganao!' : 'Pues a medias, como la cuenta.'
  if (m.clock === 0) return '¡Ha pitao justo cuando iba a ganar!'
  const hp = m.players[m.winner].hp
  if (hp === R.life) return '¡Perfecto! ¿El otro tenía mando?'
  if (hp <= R.life / 10) return '¡Le soplas y empatan!'
  return crowd[venue][(m.round - 1) % crowd[venue].length]
}

export function loserLine(m: Match) {
  const loser = m.players[1 - m.winner]
  if (loser.profile.sprites) return loser.profile.lose ?? 'Es que este mando va regular.'
  if (loser.profile.rig === 'juan' && !loser.angry)
    return m.fighters[0].id === m.fighters[1].id
      ? 'Los dos señalan la misma croqueta.'
      : 'Mira el plato. Luego mira al árbitro.'
  if (m.fighters[0].id === m.fighters[1].id) return 'Si ese soy yo, he ganao yo también.'
  return excuses[loser.profile.rig] ?? 'Es que este mando va regular.'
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
