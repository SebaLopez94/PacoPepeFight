// Small sprites authored on a pixel grid, with an ink edge like the fighters.
const shapes = {
  yen: [
    '...yyyyy...',
    '..ywwyyyo..',
    '.yoyyyyoyo.',
    'ywyoyyoyyyo',
    'ywyyooyyyyo',
    'ywoooooooyo',
    'ywyyyoyyyyo',
    'yyoooooooyo',
    '.yyyyoyyyo.',
    '..oyyyyyo..',
    '...ooooo...',
  ],
  ring: [
    '...bbwww...',
    '..bbwbbbb..',
    '...bwwbb...',
    '.yyyyyyyyy.',
    'yy.......yo',
    'wy.......yo',
    'yy.......yo',
    '.yy.....yo.',
    '..yyyyyyo..',
    '...ooooo...',
  ],
  plane: [
    '.....w.....',
    '....bwb....',
    '....bwb....',
    '...bbwwb...',
    '.bbwwwwwbb.',
    'wwwwwwwwwww',
    '....bwb....',
    '....bwb....',
    '...bwwwb...',
    '..bbb.bbb..',
  ],
  shrimp: [
    '.........w..',
    '..roooo...w.',
    '.oyyoooooo..',
    'oyyoroooowo.',
    'oyoorooooow.',
    'oor....ooo..',
    'oor......r..',
    '.oor........',
    '..ooo..oo...',
    '...roooorr..',
    '......roo...',
  ],
  note: [
    '...yyyyyyyy',
    '...yyooooyy',
    '...yy....yy',
    '...yy....yy',
    '...yy....yy',
    '...yy..yyyy',
    '...yy.ywwyy',
    '.yyyy..yyy.',
    'ywwyy......',
    '.yyy.......',
  ],
  cog: [
    '....bbb....',
    '.bb.bwb.bb.',
    '.bwwbwwwbb.',
    '..bb...bb..',
    'bbb.....bbb',
    'bwb.....bwb',
    'bbb.....bbb',
    '..bb...bb..',
    '.bbwwwbwbb.',
    '.bb.bwb.bb.',
    '....bbb....',
  ],
  // ドキドキ, a racing heartbeat. Draw unmirrored even when the fighter faces left.
  doki: [
    'p....p.p....p....',
    'p.....p.p...p....',
    'p.........pppppp.',
    'ppp.........p....',
    'p..pp........p...',
    'p....pp..pppppppp',
    'p............p...',
    'p.............p..',
    'p.............p..',
  ].map((row) => row + '..' + row),
  mate: [
    '............ww.',
    '...........wb..',
    '..........wb...',
    '.........wb....',
    '...wyyGGGwbw...',
    '..wGGgGgggGgw..',
    '..bwwwwwwwwwb..',
    '...obbbbbbbo...',
    '..oyoooccccss..',
    '.oyooocccccccs.',
    '.oooocccccccss.',
    '..ooccccccsss..',
    '...occccccss...',
    '....cssssss....',
    '....bbbbbbb....',
  ],
  leaf: [
    '........g........',
    '........g........',
    '.......gGg.......',
    '..g....gGg....g..',
    '..Gg..gGwgG..gg..',
    '..gGg..GwG..gGg..',
    '...GGg.gwG.gGg...',
    '...ggGggwgGgGg...',
    'g....gGgwgGg....g',
    '.GGgg.gGwGg.ggGG.',
    '..ggGGggwggGGgg..',
    '....gggGGGggg....',
    '.....GGgggGG.....',
    '...ggg..g..ggg...',
    '........g........',
    '........g........',
  ],
  heart: [
    '.ppp.ppp.',
    'pwwpppwwp',
    'pwppppppp',
    'ppppppppr',
    '.ppppppr.',
    '..ppppr..',
    '...ppr...',
    '....r....',
  ],
  spark: [
    '.....y.....',
    '..y..y..y..',
    '...ywywy...',
    '...ywwwy...',
    '.yywwwwwyy.',
    'yywwwwwwwyy',
    '.oywwwwwyo.',
    '...ywwwy...',
    '..o.ywy.o..',
    '....oyo....',
    '.....o.....',
  ],
  grade: [
    'wwwwwwwwwww',
    'wwwwwwwwwww',
    'wrwrwwwrrrw',
    'wrwrwwwrwrw',
    'wrrrwwwrrrw',
    'wwwrwwwwwrw',
    'wwwrwrwrrrw',
    'wwwwrwwwwww',
    'wrrrrrrrrrw',
    'wwwwwwwwwww',
  ],
  fever: [
    '......ww.',
    '.....wbww',
    '....wbww.',
    '...wrww..',
    '..wrww...',
    '.wrrw....',
    'wrrrw....',
    'wrrw.....',
    '.ww......',
  ],
  flower: [
    '...p.p...',
    '...www...',
    'pp.pwp.pp',
    'pwwpppwwp',
    '.pppypwp.',
    '..pwppp..',
    '.pww.wwp.',
    '.ppp.ppp.',
  ],
}
const colors: Record<string, string> = {
  g: '#128146',
  G: '#65ef58',
  w: '#fffceb',
  p: '#ff93ca',
  r: '#ec2853',
  b: '#92ddf2',
  y: '#ffd347',
  o: '#da7226',
  c: '#98411c',
  s: '#521d24',
}
type Sticker = keyof typeof shapes
const cache = new Map<Sticker, HTMLCanvasElement>()
function bitmap(name: Sticker) {
  const sprite = document.createElement('canvas')
  const rows = shapes[name]
  sprite.width = rows[0].length + 2
  sprite.height = rows.length + 2
  const pen = sprite.getContext('2d')!
  for (const edge of [true, false])
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue
        pen.fillStyle = edge ? '#101028' : colors[row[x]]
        if (edge) pen.fillRect(x, y, 3, 3)
        else pen.fillRect(x + 1, y + 1, 1, 1)
      }
    })
  cache.set(name, sprite)
  return sprite
}
export function stamp(c: CanvasRenderingContext2D, name: Sticker, x: number, y: number, scale: number) {
  const img = cache.get(name) ?? bitmap(name)
  c.save()
  c.imageSmoothingEnabled = false
  c.drawImage(
    img,
    Math.round(x - (img.width * scale) / 2),
    Math.round(y - (img.height * scale) / 2),
    img.width * scale,
    img.height * scale,
  )
  c.restore()
}
