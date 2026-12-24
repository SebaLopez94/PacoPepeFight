// Public entry point for sites that create or serve games. Everything under src/ can
// move or change shape. These names only change with a new release and a CHANGELOG note.
import engine from '../package.json' with { type: 'json' }
import schema from '../contracts/game.schema.json' with { type: 'json' }
import kits from '../contracts/kits.json' with { type: 'json' }
import limits from '../contracts/limits.json' with { type: 'json' }
import sample from '../content/liga/game.json' with { type: 'json' }
import { moves, rules, type Attack } from '../src/core/content.ts'
import { clipFrame } from '../src/animation/atlas.ts'
import { Fighter } from '../src/combat/fighter.ts'
import { compilePack } from '../src/packs/packs.ts'
import { parsePack } from '../src/packs/pack-schema.ts'
import { attackNames } from '../src/packs/profiles.ts'
import type { AttackName, GamePack, PackFighter } from '../src/packs/pack-schema.ts'
import type { UltimateScene } from '../src/ultimates/catalog.ts'

export { hostPage, type HostOptions } from '../src/core/host.ts'
export { simulateFight, type FightResult } from './simulate.ts'
export type { AttackName, GamePack, PackFighter }
export { limits }

const { schemaVersion, engineVersion, balanceVersion } = schema.properties
export const contract = {
  release: engine.version,
  schemaVersion: schemaVersion.const,
  engineVersion: engineVersion.const,
  balanceVersion: balanceVersion.default,
}

// The demo game, as a starting point for layouts and tests. Each call returns a new copy.
export const samplePack = () => parsePack(structuredClone(sample))

// Same check as the browser and the publishing command. Throws with the path of the field.
export const checkPack = (data: unknown): GamePack => parsePack(data)

export type Special = 'projectile' | 'lunge'
export function catalog() {
  const { ability, ultimate } = schema.$defs.combat.properties
  return {
    schemaVersion: contract.schemaVersion,
    engineVersion: contract.engineVersion,
    balanceVersion: contract.balanceVersion,
    abilities: ability.enum.map((name) => {
      const id = name as PackFighter['combat']['ability']
      const kit = kits[id]
      // Like compileFighters and advanceAction, a special without reach fires a shot.
      const special = { ...moves.slipper, ...kit.overrides.slipper }
      return {
        id,
        special: (special.reach ? 'lunge' : 'projectile') as Special,
        passive: kit.portable.passive,
        description: kit.portable.description,
      }
    }),
    presentation: {
      templates: [...schema.$defs.ultimateScene.properties.template.enum],
      effects: [...schema.$defs.ultimateCue.properties.effects.items.enum],
      events: [...schema.$defs.ultimateCue.properties.on.enum],
      choreography: {
        phases: Object.keys(schema.$defs.ultimateScene.properties.choreography.properties),
        actions: [...schema.$defs.visualAction.properties.action.enum],
        modifiers: ['move', 'rotate', 'scale'],
        maxObjects: schema.$defs.ultimateScene.properties.assets.properties.objects.maxProperties,
      },
    },
    ultimates: [...ultimate.enum] as NonNullable<PackFighter['combat']['ultimate']>[],
  }
}

export type MovePreview = {
  name: string
  // Ticks at contract speed. See hz in previewPack.
  start: number
  active: number
  recovery: number
  // One atlas cell for every tick of the move.
  frames: number[]
  // Stage units from the feet of a grounded fighter, forwards and up.
  contact: 'projectile' | 'gesture' | { reach: number; lower: number; upper: number }
}
export type FighterPreview = {
  id: string
  ability: PackFighter['combat']['ability']
  special: Special
  ultimate: {
    template: string
    choreography?: UltimateScene['choreography']
    assets?: UltimateScene['assets']
    timeline: { on: string; effects: string[] }[]
    beats: number[]
    reach: number
    targeting: 'fixed' | 'marked' | 'reactive' | 'moving'
    defense: 'high' | 'low' | 'unblockable' | 'either'
    palette: { primary: string; secondary: string }
  }
  labels: { passive: string; combo: string; payoff: string; block: string }
  combo: { route: AttackName[]; follow: AttackName; aerial: boolean }
  moves: Record<AttackName, MovePreview>
  // Every other animation of the layout. Low and air attacks carry the tick of contact.
  clips: Record<string, { frames: number[]; fps: number; contact: number }>
}
const variants: Record<string, Attack> = {
  lowPunch: 'punch',
  airPunch: 'punch',
  lowKick: 'heavy',
  airKick: 'heavy',
}

// What each fighter will do in a match, without opening a browser.
export function previewPack(data: unknown): { hz: number; fighters: FighterPreview[] } {
  const game = checkPack(data)
  const { fighters } = compilePack(game)
  return {
    hz: rules.hz,
    fighters: fighters.map((profile, i) => {
      const scene = game.fighters[i].presentation?.ultimate
      const sprites = profile.sprites!
      const style = profile.style!
      const kind = profile.ultimate.kind
      const actor = new Fighter(0, profile)
      const timeline = (clip: string, attack: Attack) => {
        const move = profile.moves[attack]
        return Array.from({ length: move.start + move.active + move.recovery }, (_, tick) =>
          clipFrame(sprites.clips[clip], tick, move, attack === 'super' && profile.ultimate.animated),
        )
      }
      const preview = {} as FighterPreview['moves']
      const attacks = Object.keys(attackNames) as Attack[]
      for (const attack of attacks) {
        const { name, start, active, recovery } = profile.moves[attack]
        actor.action = { key: attack, age: start, lastHit: -1, low: false, air: false }
        if (attack === 'super' && profile.ultimate.kind === 'counter') actor.action.triggered = true
        const box = actor.hitbox
        preview[attackNames[attack]] = {
          name,
          start,
          active,
          recovery,
          frames: timeline(attack, attack),
          contact: box
            ? { reach: box.w, lower: actor.y - box.y - box.h, upper: actor.y - box.y }
            : attack === 'slipper'
              ? 'projectile'
              : 'gesture',
        }
      }
      const clips: FighterPreview['clips'] = {}
      for (const [name, clip] of Object.entries(sprites.clips)) {
        if (attacks.includes(name as Attack)) continue
        const attack = variants[name]
        clips[name] = attack
          ? { frames: timeline(name, attack), fps: rules.hz, contact: profile.moves[attack].start }
          : { frames: clip.frames, fps: clip.fps ?? 8, contact: 0 }
      }
      return {
        id: profile.id,
        ultimate: {
          template: profile.ultimate.template,
          ...(scene?.assets && { assets: structuredClone(scene.assets) }),
          ...(scene?.choreography && { choreography: structuredClone(scene.choreography) }),
          reach: profile.moves.super.reach,
          targeting:
            kind === 'summon' || kind === 'orbital'
              ? 'marked'
              : kind === 'counter'
                ? 'reactive'
                : kind === 'environment' || kind === 'meteor' || kind === 'transformation'
                  ? 'moving'
                  : 'fixed',
          defense:
            kind === 'execution'
              ? 'unblockable'
              : kind === 'environment'
                ? 'low'
                : kind === 'meteor'
                  ? 'high'
                  : 'either',
          palette: { ...profile.ultimate.palette },
          timeline: Object.entries(profile.ultimate.cues).map(([on, effects]) => ({
            on,
            effects: [...effects],
          })),
          beats: Array.from(
            { length: Math.ceil(profile.moves.super.active / profile.moves.super.beat!) },
            (_, i) => profile.moves.super.start + i * profile.moves.super.beat!,
          ),
        },
        ability: profile.ability,
        special: profile.moves.slipper.reach ? 'lunge' : 'projectile',
        labels: {
          passive: profile.passive,
          combo: style.name,
          payoff: style.payoff,
          block: sprites.block ?? '¡Bloqueo!',
        },
        combo: {
          route: style.route.map((attack) => attackNames[attack]),
          follow: attackNames[style.follow],
          aerial: style.kind === 'spam',
        },
        moves: preview,
        clips,
      }
    }),
  }
}
