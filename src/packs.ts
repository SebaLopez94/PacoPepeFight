import kits from '../contracts/kits.json' with { type: 'json' }
import { styles } from './styles.ts'
import { atlasColumns } from './sprites.ts'
import type { GamePack, GameStage } from './pack-schema.ts'
export type { GamePack, GameStage, SpriteSpec, Clip } from './pack-schema.ts'
export { parsePack } from './pack-schema.ts'
import { arenas, classicGame, classicRoster, createProfile, moves } from './content.ts'
import type { Attack, Profile } from './content.ts'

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

// Combinations change only by selecting reviewed engine presets. A pack cannot set damage.
const ultimates = {
  rush: { ...moves.super },
  wave: {
    ...moves.super,
    start: 13,
    active: 55,
    beat: 11,
    advance: 0,
    reach: 181,
    power: 42,
    finisher: 150,
    recovery: 32,
  },
  barrage: {
    ...moves.super,
    start: 9,
    active: 36,
    beat: 6,
    advance: 3,
    reach: 91,
    power: 38,
    finisher: 141,
  },
}
export function compilePack(game: GamePack) {
  const sources: Record<string, string> = Object.create(null)
  const fighters = game.fighters.map((f) => {
    const key = 'fighter_' + f.id
    const portrait = key + '_portrait'
    const clips = game.layouts[f.layout]
    const rows =
      1 + Math.floor(Math.max(...Object.values(clips).flatMap((c) => c.frames)) / atlasColumns)
    const projectile = f.art.projectile ? key + '_shot' : undefined
    sources[portrait] = f.art.portrait
    sources[key] = f.art.atlas
    if (f.art.alternate) sources[key + '_alt'] = f.art.alternate
    if (projectile) sources[projectile] = f.art.projectile!
    const profile = createProfile({
      id: f.id,
      short: f.short ?? Array.from(f.name).slice(0, 10).join(''),
      name: f.name,
      title: f.title,
      intro: f.intro,
      win: f.win,
      lose: f.lose,
      taunts: f.taunts,
      rivals: f.rivals,
      ability: f.ability,
      attacks: { ...generic, ...f.attacks },
      portrait,
      colors: [key, f.art.alternate ? key + '_alt' : key],
      rows,
      sprites: { clips, accent: f.art.accent, projectile, block: f.block, effects: f.effects },
    })
    const neutral = kits[f.ability].portable
    const base = styles[profile.rig]
    profile.passive = f.passive ?? neutral.passive
    profile.description = neutral.description
    profile.style = {
      ...base,
      color: f.art.accent,
      name: f.combo ?? 'Combo de ' + f.name,
      detail: neutral.detail,
      label: neutral.label.toUpperCase(),
      payoff: f.payoff ?? '¡Remate!',
      hint: f.ability === 'rage' ? 'El proyectil derriba.' : base.hint,
    }
    if (f.ultimate) profile.moves.super = { ...ultimates[f.ultimate], name: profile.moves.super.name }
    return profile
  })
  for (const stage of game.stages) {
    if (stage.event) sources[stage.image + '_event'] = stage.event.sprite
    if (!stage.background) continue
    const { image, background, wide, late, wideLate } = stage
    sources[image] = background
    sources[image + 'Wide'] = wide ?? background
    sources[image + 'Late'] = late ?? background
    sources[image + 'WideLate'] = wideLate ?? wide ?? late ?? background
  }
  if (game.logo) sources.logo = game.logo
  if (game.cover) {
    sources.cover = game.cover
    sources.coverWide = game.coverWide ?? game.cover
  }
  return { fighters, sources }
}

// Both the exporter and the browser resolve built-in artwork through this list.
export function sharedArt(stages: Pick<GameStage, 'image' | 'background' | 'ambient'>[]) {
  const keys = new Set<string>()
  for (const stage of stages) {
    if (stage.ambient !== false) keys.add('street')
    if (!stage.background)
      for (const suffix of ['', 'Wide', 'Late', 'WideLate']) keys.add(stage.image + suffix)
  }
  return keys
}

export type LoadedGame = {
  title: string
  accent: string
  scope: string
  online: boolean
  fighters: Profile[]
  stages: GameStage[]
  sources: Record<string, string>
}
export function embeddedGame(sources: Record<string, string>): LoadedGame {
  const { title, accent, online } = classicGame
  return {
    title,
    accent,
    scope: packScope(classicGame),
    online,
    fighters: classicRoster,
    stages: arenas,
    sources,
  }
}
export function packScope(
  game: Pick<GamePack, 'gameId' | 'engineVersion' | 'balanceVersion' | 'contentVersion'>,
) {
  return [game.gameId, game.engineVersion, game.balanceVersion, game.contentVersion].join(':')
}
