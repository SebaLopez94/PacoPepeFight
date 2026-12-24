import { compileFighters } from './profiles.ts'
import type { GamePack, GameStage } from './pack-schema.ts'
export type { GamePack, GameStage, SpriteSpec, Clip } from './pack-schema.ts'
export { parsePack } from './pack-schema.ts'
import { arenas, classicGame, classicRoster, moves } from '../core/content.ts'
import type { Profile } from '../core/content.ts'

export function compilePack(game: GamePack) {
  const { fighters, sources } = compileFighters(game, moves)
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
  balanceVersion: number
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
    balanceVersion: classicGame.balanceVersion,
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
