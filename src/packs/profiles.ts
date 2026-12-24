import { compileScene, objectKey, ultimateMove } from '../ultimates/catalog.ts'
import kits from '../../contracts/kits.json' with { type: 'json' }
import { styles } from '../combat/styles.ts'
import { atlasColumns } from '../animation/sprites.ts'
import { isArcade } from './pack-schema.ts'
import type { AttackName, GamePack, SpriteSpec } from './pack-schema.ts'
import type { Attack, Move, Profile } from '../core/content.ts'

// The manifest uses gameplay terms. Existing action keys stay internal to the simulation.
export const attackNames: Record<Attack, AttackName> = {
  jab: 'jab',
  punch: 'punch',
  kick: 'kick',
  heavy: 'heavy',
  grab: 'grab',
  slipper: 'special',
  ram: 'dashAttack',
  upper: 'uppercut',
  super: 'ultimate',
  taunt: 'taunt',
}
const generic: Record<Attack, string> = {
  jab: 'Directo',
  punch: 'Puño fuerte',
  kick: 'Patada',
  heavy: 'Patada fuerte',
  grab: 'Agarre',
  slipper: 'Especial',
  ram: 'Embestida',
  upper: 'Gancho',
  super: 'Definitiva',
  taunt: 'Provocar',
}

function compileClips(layout: SpriteSpec['clips']) {
  const clips = { ...layout }
  for (const [action, name] of Object.entries(attackNames)) {
    if (action === name) continue
    clips[action] = layout[name]
    delete clips[name]
  }
  return clips
}

export function compileFighters(game: GamePack, moves: Record<Attack, Move>) {
  const sources: Record<string, string> = Object.create(null)
  const fighters = game.fighters.map((fighter): Profile => {
    const { id, identity, appearance: art, combat, dialogue, attackNames: named } = fighter
    const { ability, ultimate } = combat
    const kit = kits[ability]
    const { rig, portable } = kit
    const layout = game.layouts[art.layout]
    const native = isArcade(layout)
    const key = native ? art.atlas.slice(0, -5) : 'fighter_' + id
    const portrait = native ? art.portrait.slice(0, -5) : key + '_portrait'
    const alternate = art.alternate ? (native ? art.alternate.slice(0, -5) : key + '_alt') : key
    sources[portrait] = art.portrait
    sources[key] = art.atlas
    if (art.alternate) sources[alternate] = art.alternate
    let rows: number
    let sprites: SpriteSpec | undefined
    if (native) {
      rows = layout.arcadeRows
    } else {
      const clips = compileClips(layout)
      rows = 1 + Math.floor(Math.max(...Object.values(clips).flatMap((c) => c.frames)) / atlasColumns)
      const projectile = art.projectile ? key + '_shot' : undefined
      if (projectile && art.projectile) sources[projectile] = art.projectile
      sprites = { clips, accent: art.accent, projectile, block: combat.block, effects: art.effects }
    }

    const attacks = {} as Profile['moves']
    const overrides = kit.overrides as Partial<Record<Attack, Partial<Move>>>
    for (const action of Object.keys(attackNames) as Attack[]) {
      const name = named[attackNames[action]] ?? generic[action]
      const base =
        action === 'super' && ultimate
          ? ultimateMove(moves.super, ultimate, game.balanceVersion)
          : { ...moves[action], ...overrides[action] }
      attacks[action] = { ...base, name }
    }

    const scene = fighter.presentation?.ultimate
    const plan = compileScene(ultimate, scene, art.accent, key)
    if (plan.prop) sources[plan.prop] = scene!.assets!.prop!
    if (plan.background) sources[plan.background] = scene!.assets!.background!
    for (const [name, path] of Object.entries(scene?.assets?.objects ?? {}))
      sources[objectKey(key, name)] = path
    const style = styles[rig]
    return {
      id,
      ultimate: plan,
      rig,
      ability,
      name: identity.name,
      title: identity.title,
      short: identity.shortName ?? Array.from(identity.name).slice(0, 10).join(''),
      portrait,
      colors: [key, alternate],
      rows,
      sprites,
      intro: dialogue.intro,
      win: dialogue.victory,
      lose: dialogue.defeat,
      taunts: dialogue.taunts,
      rivals: dialogue.rivals,
      moves: attacks,
      passive: combat.passive ?? (native ? kit.passive : portable.passive),
      description: native ? kit.description : portable.description,
      style: {
        ...style,
        color: art.accent,
        name: combat.combo ?? (native ? style.name : 'Combo de ' + identity.name),
        payoff: combat.payoff ?? (native ? style.payoff : '¡Remate!'),
        detail: native ? style.detail : portable.detail,
        label: native ? style.label : portable.label.toUpperCase(),
        hint: !native && ability === 'rage' ? 'El proyectil derriba.' : style.hint,
      },
    }
  })
  return { fighters, sources }
}
