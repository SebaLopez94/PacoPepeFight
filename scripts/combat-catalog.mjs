// Read-only discovery for portable pack editors. Keep the simulation and its numbers in the game.
import schema from '../contracts/game.schema.json' with { type: 'json' }
import kits from '../contracts/kits.json' with { type: 'json' }
import { moves } from '../src/core/content.ts'

function combatCatalog() {
  const { schemaVersion, engineVersion, balanceVersion } = schema.properties
  const { ability, ultimate } = schema.$defs.combat.properties
  return {
    schemaVersion: schemaVersion.const,
    engineVersion: engineVersion.const,
    balanceVersion: balanceVersion.const,
    abilities: ability.enum.map((id) => {
      const kit = kits[id]
      // Like compileFighters and advanceAction, a special without reach fires a shot.
      const special = { ...moves.slipper, ...kit.overrides.slipper }
      return {
        id,
        special: special.reach ? 'lunge' : 'projectile',
        passive: kit.portable.passive,
        description: kit.portable.description,
      }
    }),
    ultimates: [...ultimate.enum],
  }
}

console.log(JSON.stringify(combatCatalog(), null, 2))
