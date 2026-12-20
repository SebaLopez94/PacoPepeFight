import { packFiles } from './pack-files.mjs'
const { game, assets } = await packFiles(process.argv[2] ?? 'content/liga')
console.log(
  game.gameId,
  game.fighters.length,
  'fighters,',
  game.stages.length,
  'stages,',
  assets.size,
  'assets OK',
)
