// Portable example. All motion is in the manifest, not in the artwork.
const scene = {
  palette: { primary: '#38cfff', secondary: '#fff5bd' },
  assets: {
    background: 'summit.webp',
    objects: { skier: 'skier.webp', snow: 'flake.webp', ball: 'snowball.webp', wrench: 'spanner.webp' },
  },
  choreography: {
    activation: [
      {
        action: 'rain',
        asset: 'snow',
        duration: 40,
        layer: 'back',
        count: 14,
        spread: 680,
        size: 26,
        rotate: 90,
      },
    ],
    charge: [
      { action: 'attach', asset: 'ball', duration: 13, x: 58, y: -28, size: 22, scale: 260, rotate: 90 },
    ],
    attack: [
      {
        action: 'rain',
        asset: 'snow',
        duration: 55,
        spread: 520,
        layer: 'back',
        size: 24,
        count: 13,
        rotate: 120,
      },
      { action: 'transform', asset: 'skier', duration: 55, size: 188 },
      {
        action: 'spawn',
        asset: 'ball',
        duration: 16,
        x: -48,
        y: 4,
        size: 46,
        move: { x: 105, y: 0, arc: 27 },
        rotate: 300,
      },
    ],
    hit: [
      { action: 'explode', asset: 'snow', duration: 16, spread: 87, count: 9, size: 31, rotate: 120 },
    ],
    block: [
      {
        action: 'spawn',
        asset: 'ball',
        duration: 15,
        size: 35,
        move: { x: -65, y: 30, arc: 56 },
        rotate: -180,
      },
    ],
    miss: [
      {
        action: 'spawn',
        asset: 'ball',
        duration: 18,
        size: 29,
        x: 85,
        move: { x: 78, y: 75 },
        rotate: 240,
      },
    ],
    interrupted: [{ action: 'explode', asset: 'snow', duration: 14, count: 5, spread: 53, size: 21 }],
    finale: [
      { action: 'camera', at: 3, duration: 28, x: 45, zoom: 112 },
      {
        action: 'rain',
        asset: 'snow',
        layer: 'back',
        duration: 78,
        count: 14,
        spread: 710,
        size: 28,
        rotate: 120,
      },
      {
        action: 'rain',
        asset: 'wrench',
        layer: 'back',
        duration: 45,
        count: 5,
        spread: 680,
        size: 63,
        rotate: 270,
      },
      { action: 'transform', asset: 'skier', duration: 78, size: 275 },
      {
        action: 'spawn',
        asset: 'ball',
        duration: 16,
        x: -90,
        y: -14,
        move: { x: 158, y: 15, arc: 34 },
        size: 54,
        scale: 240,
        rotate: 260,
      },
      {
        action: 'explode',
        asset: 'snow',
        at: 15,
        duration: 23,
        x: 77,
        y: -8,
        count: 10,
        size: 55,
        spread: 174,
        rotate: 240,
      },
      {
        action: 'attach',
        asset: 'snow',
        target: 'rival',
        at: 18,
        duration: 22,
        y: -55,
        size: 37,
        rotate: 200,
      },
    ],
    knockout: [
      {
        action: 'explode',
        asset: 'wrench',
        duration: 24,
        x: 139,
        y: -35,
        size: 49,
        spread: 140,
        count: 6,
        rotate: 240,
      },
    ],
  },
}

async function sprites(render, box, plate, limb, ink) {
  const ice = '#84d9fb',
    snow = '#f3ffff',
    shade = '#4380bd',
    red = '#ff3e47',
    gold = '#ffb426'
  const path = (d, fill) => '<path d="' + d + '" fill="' + fill + '"/>'
  const group = (s, transform) => '<g transform="' + transform + '">' + s + '</g>'
  const ball =
    path('M7 0H17V2H21V5H23V8H24V16H22V20H19V22H16V24H8V23H5V21H2V18H0V7H2V4H4V2H7Z', ink) +
    path('M7 2H17V4H20V6H21V9H22V16H20V19H17V21H8V20H6V19H4V16H2V8H4V5H7Z', ice) +
    path('M7 2H16V4H18V6H20V13H18V16H15V18H7V16H4V13H2V8H4V5H7Z', snow) +
    box(6, 7, 3, 2, '#bceaff') +
    box(9, 5, 4, 2, '#bceaff') +
    box(16, 12, 2, 2, ice)
  await render(ball, 24, 24, 'snowball.webp')
  let flake = ''
  for (let i = 0; i < 6; i++)
    flake += group(
      box(10, 1, 3, 11, shade) +
        box(8, 4, 7, 3, shade) +
        box(11, 1, 1, 10, snow) +
        box(9, 4, 5, 2, snow),
      'rotate(' + 60 * i + ' 11.5 11.5)',
    )
  await render(flake + box(10, 10, 3, 3, snow), 23, 23, 'flake.webp')
  const wrench =
    plate(3, 8, 4, 17, '#7197d5') +
    box(4, 11, 1, 10, snow) +
    plate(2, 22, 6, 5, '#adcaff') +
    box(4, 24, 2, 2, ink) +
    plate(1, 4, 8, 6, '#a1c8ed') +
    box(0, 0, 4, 7, ink) +
    box(6, 0, 4, 7, ink) +
    box(1, 1, 2, 5, snow) +
    box(7, 1, 2, 5, ice) +
    box(2, 7, 6, 1, snow)
  await render(wrench, 10, 28, 'spanner.webp')
  const ski = plate(1, 3, 49, 3, red) + limb(49, 4, 55, 1, 2, gold) + box(5, 4, 16, 1, gold)
  const skier =
    group(ski, 'translate(3 54) rotate(-5)') +
    group(ski, 'translate(5 58) rotate(-5)') +
    limb(33, 34, 53, 24, 3, '#da783c') +
    group(wrench, 'translate(46 10) rotate(-12) scale(.8)') +
    plate(49, 22, 8, 6, red) +
    group(ball, 'translate(10 23) scale(1.43)') +
    limb(17, 35, 7, 25, 3, '#c07032') +
    plate(3, 20, 8, 8, red) +
    box(5, 21, 5, 2, '#ffb566') +
    group(ball, 'translate(19 5) scale(1.05)') +
    plate(17, 25, 24, 5, red) +
    box(26, 26, 4, 4, gold) +
    path('M19 24L3 15V22L10 28L20 30Z', ink) +
    path('M18 25L5 18V22L11 26L18 28Z', red) +
    plate(21, 4, 18, 6, '#4261b9') +
    plate(25, 1, 10, 4, ice) +
    plate(18, 9, 26, 3, '#74a4e7') +
    plate(24, 14, 20, 6, ink) +
    box(25, 15, 7, 4, '#16dfff') +
    box(35, 15, 8, 4, '#16dfff') +
    box(29, 15, 2, 3, snow) +
    box(39, 15, 2, 3, snow) +
    path('M35 19L51 22L35 25Z', ink) +
    path('M36 20L47 22L36 23Z', '#ff8e14') +
    box(32, 33, 4, 4, ink) +
    box(32, 41, 4, 4, ink) +
    box(30, 48, 4, 3, ink)
  await render(skier, 64, 64, 'skier.webp')
  let bg = box(0, 0, 160, 90, '#1c3368') + box(0, 19, 160, 30, '#3f79b8') + box(0, 37, 160, 24, ice)
  for (const [x, y] of [
    [-23, 13],
    [25, 2],
    [77, 21],
    [100, 7],
  ]) {
    bg += group(
      path('M0 65L40 0L91 65Z', '#446ca4') +
        path('M0 65L40 0L29 37L43 27L23 65Z', '#93c9e6') +
        path('M21 31L40 0L62 28L46 19L50 27L40 18L32 32L34 21Z', snow),
      'translate(' + x + ' ' + y + ')',
    )
  }
  bg += path('M0 60L60 65L160 56V90H0Z', '#acdafa') + path('M0 76L160 61V90H0Z', snow)
  await render(bg, 160, 90, 'summit.webp')
}
module.exports = { scene, sprites }
