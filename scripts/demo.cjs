// Deterministic reference pack. No AI, network, proprietary characters or engine imports.
// Render on a 56px grid and enlarge by a whole factor to preserve the arcade outlines.
const sharp = require('sharp')
const winter = require('./snow-scene.cjs')
const { mkdirSync, writeFileSync } = require('node:fs')
const folder = 'content/liga/'
mkdirSync(folder, { recursive: true })
const names = [
  'Voltio',
  'Tuerca',
  'Turbina',
  'Rayo',
  'Cobre',
  'Óxido',
  'Chispa',
  'Cromo',
  'Bujía',
  'Níquel',
  'Bobina',
  'Fusible',
  'Trinquete',
  'Titanio',
  'Pistón',
  'Dinamo',
  'Remache',
  'Palanca',
  'Cobalto',
  'Nitro',
]
const colors = [
  'ff5244',
  '3ec7ff',
  'a5ee39',
  'fbbe28',
  'f478ba',
  'ff8124',
  '52ffd0',
  'bea4ff',
  'ffda63',
  '6abbfd',
  'fd807e',
  'c3e545',
  '41dee3',
  'fa4d99',
  'a5bada',
  'f89733',
  '3cb5fc',
  'd384ff',
  '687bff',
  'f35246',
]
const templates = [
  'shockCircuit',
  'steelPress',
  'judgment',
  'prismBreak',
  'solarFlare',
  'impactCrater',
  'monsoon',
  'inferno',
  'hyperdrive',
  'gravityWell',
  'toxicCloud',
  'soundSystem',
  'overdrive',
  'avalanche',
  'neonBlitz',
  'cosmicFall',
  'phantomStrike',
  'tempest',
  'supernova',
  'mechanicalOverload',
]
const voltioScene = {
  palette: { primary: '#ff5244', secondary: '#fff5ab' },
  timeline: [
    { on: 'charge', effects: ['electricAura', 'gears'] },
    { on: 'hit', effects: ['electricBurst', 'sparks'] },
  ],
}
const supers = [
  'Cortocircuito',
  'Rosca pasada',
  'Viento de cara',
  'Tormenta seca',
  'Cable pelado',
  'Desguace exprés',
  'Arco voltaico',
  'Baño de metal',
  'Arranque en frío',
  'Cambio suelto',
  'Campo magnético',
  'Sobrecarga',
  'Llave maestra',
  'Alud de chatarra',
  'Punto muerto',
  'Corriente alterna',
  'Prensa de choque',
  'Fuerza bruta',
  'Núcleo azul',
  'Última vuelta',
]
const abilities = Object.keys(require('../contracts/kits.json'))
const clip = (...frames) => ({ frames })
const strike = (contactFrame, ...frames) => ({ frames, contactFrame })
const layout = {
  idle: clip(0, 0, 1, 1),
  walk: clip(2, 0, 3, 1),
  low: clip(4),
  jump: clip(5),
  guard: clip(6),
  hurt: clip(7),
  ko: clip(8),
  victory: clip(9, 9, 10, 10),
  jab: strike(1, 11, 12, 11),
  punch: strike(2, 11, 12, 13, 12, 11),
  kick: strike(1, 14, 15, 14),
  heavy: strike(2, 11, 14, 16, 15, 14),
  grab: strike(1, 11, 17, 7, 0),
  special: strike(2, 11, 18, 19, 18, 0),
  dashAttack: strike(1, 4, 20, 11),
  uppercut: strike(2, 4, 11, 21, 5, 0),
  ultimate: strike(2, 4, 18, 22, 19, 11, 0),
  taunt: strike(1, 0, 23, 0),
}
const ink = '#100e29',
  shine = '#fff9c9'
const box = (x, y, w, h, fill) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>'
const limb = (x, y, a, b, w, color) =>
  '<path d="M' +
  x +
  ' ' +
  y +
  'L' +
  a +
  ' ' +
  b +
  '" stroke="' +
  ink +
  '" stroke-width="' +
  (w + 2) +
  '"/><path d="M' +
  x +
  ' ' +
  y +
  'L' +
  a +
  ' ' +
  b +
  '" stroke="' +
  color +
  '" stroke-width="' +
  w +
  '"/>'
function plate(x, y, w, h, col) {
  return (
    box(x - 1, y + 1, w + 2, h - 2, ink) +
    box(x, y - 1, w, h + 2, ink) +
    box(x, y, w, h, col) +
    box(x, y, w, 1, shine) +
    box(x, y + h - 2, w, 2, '#19163e77')
  )
}
function robot(i, n, portrait = false) {
  const col = '#' + colors[i],
    dark = '#373357'
  const x = n === 7 ? 23 : [13, 20].includes(n) ? 32 : 27
  const y = n === 4 ? 34 : n === 1 || n === 11 ? 27 : n === 5 ? 21 : 25
  const kick = [14, 15, 16].includes(n)
  const stance = n === 2 ? 5 : n === 3 ? 12 : 9
  let s = ''
  for (const side of [-1, 1]) {
    const [ax, ay] =
      side > 0 && kick
        ? n === 14
          ? [35, 39]
          : n === 15
            ? [49, 31]
            : [49, 20]
        : [27 + stance * side, n === 5 ? 42 + side * 3 : 51]
    const kx = side > 0 && kick ? 39 : ax + 1,
      ky = side > 0 && kick ? 29 : ay - 8
    s +=
      limb(27, y + 9, kx, ky, 5, dark) + limb(kx, ky, ax, ay, 6, col) + plate(ax - 4, ay - 2, 10, 5, col)
  }
  s +=
    limb(27, y + 10, x, y, 10, dark) +
    plate(x - 9, y - 4, 18, 11, col) +
    plate(x - 4, y - 2, 8, 7, dark) +
    box(x - 2, y, 4, 2, shine)
  const left = n === 9 || n === 10 || n === 22 ? [x - 12, 9] : n === 7 ? [x - 14, 32] : [x - 8, y + 1]
  const right = {
    6: [34, 17],
    7: [36, 30],
    9: [41, 10],
    10: [39, 7],
    11: [34, 25],
    12: [45, 22],
    13: [50, 20],
    17: [44, 26],
    18: [36, 19],
    19: [45, 25],
    20: [44, 21],
    21: [36, 6],
    22: [49, 22],
    23: [41, 13],
  }[n] ?? [x + 14, y - 4]
  const hx = x + 1,
    hy = y - 13
  if (i % 5 === 0) s += limb(hx - 4, hy - 3, hx - 7, hy - 9, 1, shine) + box(hx - 9, hy - 11, 4, 4, col)
  if (i % 5 === 1) s += plate(hx - 3, hy - 10, 6, 6, col)
  if (i % 5 === 2) for (const d of [-1, 1]) s += limb(hx + d * 6, hy, hx + d * 11, hy - 9, 3, shine)
  if (i % 5 === 3) s += plate(hx - 11, hy - 8, 20, 6, dark)
  if (i % 5 === 4) s += plate(hx - 4, hy - 10, 6, 5, shine) + box(hx - 2, hy - 10, 2, 6, col)
  s +=
    plate(hx - 9, hy - 6, 18, 13, col) +
    plate(hx - 12, hy - 2, 5, 7, dark) +
    box(hx - 5, hy - 2, 14, 6, ink)
  if (i % 4 === 0) s += box(hx - 3, hy, 11, 2, shine)
  if (i % 4 === 1) s += box(hx, hy - 1, 5, 4, shine) + box(hx + 2, hy, 2, 2, ink)
  if (i % 4 === 2) s += box(hx - 4, hy - 1, 5, 3, shine) + box(hx + 5, hy - 1, 3, 3, shine)
  if (i % 4 === 3) for (let k = 0; k < 4; k++) s += box(hx - 4 + k * 3, hy - 1, 2, 4, shine)
  s += box(hx - 1, hy + 5, 8, 1, ink)
  if (!portrait)
    for (const [ax, ay] of [right, left]) {
      const side = ax > x ? 1 : -1
      s +=
        limb(x + side * 7, y + 1, ax, ay + 3, 5, dark) +
        plate(ax - 4, ay - 4, 9, 9, col) +
        box(ax - 2, ay, 6, 2, ink)
    }
  return n === 8 ? '<g transform="translate(52 27) rotate(90)">' + s + '</g>' : s
}
async function render(body, w, h, path) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" shape-rendering="crispEdges">' +
    body +
    '</svg>'
  await sharp(Buffer.from(svg))
    .resize(w * 4, h * 4, { kernel: 'nearest' })
    .webp({ lossless: true })
    .toFile(folder + path)
}
// A custom stage also exercises the optional wide background and moving props.
async function factory() {
  let seed = 21
  const rand = (n) => {
    seed = (seed * 16807) % 2147483647
    return seed % n
  }
  const dots = (x, y, n, step, col) =>
    Array.from({ length: n }, (_, i) => box(x + i * step, y, 2, 1, col)).join('')
  const line = (x, y, a, b, col) =>
    '<path d="M' + x + ' ' + y + ' L' + a + ' ' + b + '" stroke="' + col + '" fill="none"/>'
  let s =
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#130e35"/><stop offset=".44" stop-color="#634298"/><stop offset=".72" stop-color="#fa7860"/><stop offset="1" stop-color="#f8b25c"/></linearGradient></defs>' +
    box(0, 0, 640, 180, 'url(#sky)')
  for (let i = 0; i < 230; i++) s += box(rand(640), rand(90), 1, 1, '#eedafa99')
  for (let y = -26; y < 26; y++) {
    const h = Math.round(Math.sqrt(26 * 26 - y * y))
    if (y < 4 || y % 4 !== 0) s += box(392 - h, 53 + y, h * 2, 1, y < 0 ? '#ffe9a8' : '#ffb683')
  }
  for (const offset of [0, 20])
    for (let x = 0; x < 640; x += 10 + rand(10)) {
      const top = 48 + rand(38) + offset
      s +=
        box(x, top, 18, 119 - top, offset ? '#231c4d' : '#473067') + box(x + 6, top - 5, 1, 6, '#442d66')
      for (let j = 0; j < 4; j++)
        s += dots(x + 1, top + 3 + j * 5, 4, 4, ['#ffbe78', '#ed779c', '#7167ba'][rand(3)])
    }
  for (const x of [44, 175, 227, 449, 533]) {
    const y = rand(26) + 22
    s +=
      box(x, y, 9, 119 - y, ink) + box(x + 6, y, 2, 94 - y, '#703f70') + box(x - 1, y, 11, 2, '#ef815f')
    for (let i = 0; i < 4; i++) s += box(x - 1, y + 7 + i * 13, 11, 2, '#301d4a')
  }
  for (const x of [35, 295, 475]) {
    s +=
      box(x, 61, 6, 75, ink) +
      box(x - 39, 59, 94, 4, ink) +
      line(x - 36, 59, x + 4, 43, ink) +
      line(x + 4, 43, x + 51, 59, ink) +
      box(x + 4, 43, 2, 18, ink) +
      box(x + 44, 63, 1, 17, ink) +
      box(x + 41, 80, 7, 3, ink)
  }
  s += box(0, 107, 640, 40, '#16102a') + box(0, 109, 640, 2, '#8a4888')
  for (let x = 0; x < 640; x += 25) {
    s +=
      box(x, 101, 2, 35, ink) +
      box(x, 101, 2, 2, '#fb8758') +
      box(x + 4, 112, 19, 17, '#2b2350') +
      dots(x + 6, 116, 4, 4, '#47ebef')
    for (let i = 0; i < 7; i++) s += box(x + 5, 119 + i, 16, 1, i % 2 ? '#191632' : '#383062')
  }
  s += box(0, 130, 640, 50, '#2a2446') + box(0, 130, 640, 2, '#f08b67') + box(0, 133, 640, 2, ink)
  for (let x = -160; x < 800; x += 28)
    s += line(x, 135, Math.round((x - 320) * 1.5 + 320), 180, '#17132f')
  for (let y of [137, 142, 150, 164, 179])
    s += box(0, y, 640, 1, '#17132f') + box(0, y + 1, 640, 1, '#554068')
  for (let i = 0; i < 550; i++)
    s += box(rand(640), 135 + rand(45), rand(9) + 1, 1, ['#ea886546', '#9686f138', '#34224d'][rand(3)])
  for (let x = 0; x < 640; x += 11) s += box(x, 167, 8, 2, '#f6ac54')
  for (const [w, name] of [
    [320, 'yard.webp'],
    [640, 'yard-wide.webp'],
  ]) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="180" viewBox="' +
      (640 - w) / 2 +
      ' 0 ' +
      w +
      ' 180" shape-rendering="crispEdges">' +
      s +
      '</svg>'
    await sharp(Buffer.from(svg))
      .resize(w * 4, 720, { kernel: 'nearest' })
      .webp({ lossless: true })
      .toFile(folder + name)
  }
  const ship =
    plate(4, 4, 19, 6, '#514981') +
    box(2, 7, 24, 3, ink) +
    box(5, 8, 13, 1, '#4effdf') +
    plate(10, 1, 8, 4, '#58cac7') +
    box(19, 5, 4, 1, '#ffb74c')
  await render(ship, 28, 12, 'taxi.webp')
}

async function main() {
  const { formatManifest } = await import('./manifest.mjs')
  const { parsePack } = await import('../src/packs/pack-schema.ts')
  await factory()
  await winter.sprites(render, box, plate, limb, ink)
  const fighters = []
  for (const [i, name] of names.entries()) {
    const id = 'bot-' + (i + 1),
      art = { portrait: id + '-face.webp', atlas: id + '.webp', accent: '#' + colors[i] }
    let body = ''
    for (let j = 0; j < 24; j++)
      body +=
        '<g transform="translate(' +
        (j % 3) * 56 +
        ' ' +
        Math.floor(j / 3) * 56 +
        ')">' +
        robot(i, j) +
        '</g>'
    await render(body, 168, 448, art.atlas)
    await render(
      box(0, 0, 40, 40, ink) +
        box(0, 8, 40, 23, art.accent) +
        '<g transform="translate(-18 2) scale(1.39)">' +
        robot(i, 0, true) +
        '</g>',
      40,
      40,
      art.portrait,
    )
    const next = (i + 1) % names.length
    fighters.push({
      id,
      identity: {
        name,
        ...(name === 'Trinquete' ? { shortName: 'Trinqui' } : {}),
        title: 'Serie ' + String(i + 1).padStart(2, '0') + ' · ' + supers[i],
      },
      appearance: {
        portrait: art.portrait,
        atlas: art.atlas,
        layout: 'metal',
        accent: art.accent,
        effects: [
          { action: ['spark', 'rain', 'ring'][i % 3], at: 0, duration: 25 },
          { action: 'ring', at: 10, duration: 20, color: '#fdf3be' },
        ],
      },
      presentation: {
        ultimate: {
          template: templates[i],
          ...(i === 0 ? voltioScene : templates[i] === 'avalanche' ? winter.scene : {}),
        },
      },
      combat: {
        ability: abilities[i % abilities.length],
        ultimate: ['rush', 'wave', 'barrage'][i % 3],
        combo: 'Serie ' + (i + 1),
      },
      dialogue: {
        intro: 'Soy ' + name + '. ¿Has traído la garantía?',
        victory: 'Al desguace con ese cacharro.',
        defeat: 'Era el cable. Seguro.',
        taunts: ['Te falta un tornillo.', '¿Te has quedado sin pilas?'],
        rivals: {
          ['bot-' + (next + 1)]: {
            opening: '¿Otra vez tú, ' + names[next] + '?',
            reply: 'Te voy a dejar para piezas.',
          },
        },
      },
      attackNames: { special: 'Descarga ' + (i + 1), ultimate: supers[i] },
    })
  }
  const game = {
    schemaVersion: 2,
    gameId: 'liga',
    contentVersion: 5,
    engineVersion: '1',
    balanceVersion: 3,
    title: 'Liga de Chatarra',
    accent: '#7fffe3',
    online: true,
    stages: [
      {
        image: 'malpica',
        name: 'Circuito neón',
        place: 'La nave',
        time: '03:00',
        line: 'A ver quién aguanta hasta que salten los plomos.',
        background: 'yard.webp',
        wide: 'yard-wide.webp',
        ambient: false,
        event: { sprite: 'taxi.webp', width: 48, height: 44, period: 19 },
      },
      {
        image: 'islantilla',
        name: 'Costa de óxido',
        place: 'El espigón',
        time: 'Ocaso',
        line: 'Salitre, arena y tres años sin pasar la ITV.',
      },
    ],
    layouts: { metal: layout },
    fighters,
  }
  writeFileSync(folder + 'game.json', formatManifest(parsePack(game)))
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
