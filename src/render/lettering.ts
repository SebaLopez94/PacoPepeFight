// Keep display text literal in SVG labels and in HTML, including ampersands.
export function escapeText(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
// Compact bitmap typeface. Each row is a five-bit mask.
const glyphs: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [30, 1, 1, 14, 1, 1, 30],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 16, 30, 1, 1, 30],
  '6': [14, 16, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 1, 14],
  '.': [0, 0, 0, 0, 0, 0, 4],
  '-': [0, 0, 0, 31, 0, 0, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4],
  '¿': [4, 0, 4, 8, 16, 17, 14],
  '¡': [4, 0, 4, 4, 4, 4, 4],
  ':': [0, 4, 0, 0, 4, 0, 0],
}
export function pixel(text: string, height = 22) {
  const label = escapeText(text)
  const letters = Array.from(text.toUpperCase())
  if (letters.some((char) => char !== ' ' && !glyphs[char.normalize('NFD')[0]])) {
    const width = Math.max(1, letters.length) * height
    return (
      '<svg class="type" role="img" aria-label="' +
      label +
      '" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '"><text x="50%" y="82%" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-weight="900" font-size="' +
      height +
      '">' +
      label +
      '</text></svg>'
    )
  }
  let x = 0,
    d = ''
  for (const char of letters) {
    const [key, mark] = char.normalize('NFD')
    if (mark) d += 'M' + (x + 2) + ' -1h2l1 -1h-2Z'
    glyphs[key]?.forEach((bits, y) => {
      for (let i = 0; i < 5; i++)
        if (bits & (16 >> i)) d += 'M' + (x + i) + ' ' + y + 'h1.48v1.08h-1.48Z'
    })
    x += key === ' ' ? 4 : 7
  }
  return (
    '<svg class="type" role="img" aria-label="' +
    label +
    '" width="' +
    ((x - 1) * height) / 7 +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    (x - 1) +
    ' 7"><path fill="currentColor" d="' +
    d +
    '"/></svg>'
  )
}
// Original, slanted arcade wordmark. Outlines use the same paths at stepped depths.
let brand: { title: string; image?: string } | undefined
export function configureBrand(title: string, image?: string) {
  brand = { title: escapeText(title), image }
}
export function logo() {
  if (brand) {
    if (brand.image) return '<img class="logo" alt="' + brand.title + '" src="' + brand.image + '">'
    const words = brand.title.split(' ')
    const last = words.length > 1 ? words.pop() : ''
    return (
      '<div class="logo custom-logo"><strong>' +
      words.join(' ') +
      '</strong><span>' +
      last +
      '</span></div>'
    )
  }
  const chars: Record<string, string> = {
    P: 'M0 0H44L52 8V42L44 50H19V76H0ZM19 15V35H33V15Z',
    A: 'M0 76V12L12 0H43L54 11V76H35V54H19V76ZM19 16V39H35V16Z',
    C: 'M10 0H43L52 9V27H33V16H19V60H33V49H52V67L43 76H10L0 66V10Z',
    O: 'M10 0H44L54 10V66L44 76H10L0 66V10ZM19 16V60H35V16Z',
    E: 'M0 0H50V16H19V30H44V45H19V60H50V76H0Z',
    F: 'M0 0H53V16H20V31H45V47H20V76H0Z',
    I: 'M0 0H23V76H0Z',
    G: 'M10 0H45L54 9V24H35V16H19V60H35V46H27V31H54V67L45 76H10L0 66V10Z',
    H: 'M0 0H19V29H35V0H54V76H35V46H19V76H0Z',
    T: 'M0 0H55V17H37V76H17V17H0Z',
    S: 'M10 0H54V16H19V30H45L54 39V66L44 76H0V60H35V46H9L0 37V10Z',
  }
  function row(word: string, id: string, paint: string) {
    let x = 0,
      paths = ''
    for (const c of word) {
      if (c === ' ') {
        x += 14
        continue
      }
      paths += '<path transform="translate(' + x + ')" d="' + chars[c] + '"/>'
      x += c === 'I' ? 29 : 59
    }
    return (
      '<defs><g id="' +
      id +
      '" fill-rule="evenodd">' +
      paths +
      '</g></defs>' +
      [
        [11, 10, '#09051c'],
        [8, 6, '#ad1322'],
        [5, 4, '#ff4320'],
        [0, 6, '#110925'],
        [0, 1.3, paint],
      ]
        .map(
          ([dy, sw, color]) =>
            '<use href="#' +
            id +
            '" y="' +
            dy +
            '" stroke="' +
            color +
            '" stroke-width="' +
            sw +
            '" fill="' +
            color +
            '" stroke-linejoin="bevel"/>',
        )
        .join('')
    )
  }
  return `<svg class="logo" role="img" aria-label="Paco Pepe Fights" viewBox="0 0 550 214">
 <defs>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fffdd5"/><stop offset=".12" stop-color="#fff078"/><stop offset=".54" stop-color="#ffc326"/><stop offset=".55" stop-color="#ffab11"/><stop offset="1" stop-color="#f44a13"/></linearGradient>
 <linearGradient id="ice" x2="0" y2="1"><stop stop-color="white"/><stop offset=".47" stop-color="#fffde7"/><stop offset=".48" stop-color="#ffd542"/><stop offset="1" stop-color="#ff8d0b"/></linearGradient>
 <path id="wing" d="M0 0H115L110 14H24ZM20 22H109L103 35H48ZM43 43H100L95 55H68Z"/>
 </defs>
 <g fill="#fa3424" stroke="#17071d" stroke-width="4" paint-order="stroke"><use href="#wing" transform="translate(0 115)"/><use href="#wing" transform="translate(538 115) scale(-1 1)"/></g>
 <g transform="translate(56 13) skewX(-11) scale(.99 1.14)">${row('PACO PEPE', 'paco', 'url(#sun)')}</g>
 <g transform="translate(120 103) skewX(-11) scale(1.03 1.12)">${row('FIGHTS', 'fights', 'url(#ice)')}</g>
 <g fill="#fffadc"><path d="M65 0L68 16L84 19L68 22L65 38L62 22L46 19L62 16Z"/><path d="M433 155L436 168L449 171L436 174L433 187L430 174L417 171L430 168Z"/></g></svg>`
}
const icons: Record<string, string> = {
  rotate: 'M8 1H16V3H20V5H22V9H25L21 14L17 9H20V6H18V4H16V3H8ZM17 23H9V21H5V19H3V15H0L4 10L8 15H5V18H7V20H9V21H17ZM8 5H17V19H8ZM10 7V16H15V7Z',
  fist: 'M3 9H5V5H8V10H9V3H12V9H13V3H16V9H17V5H20V12H13V14H21V17H19V19H17V22H7V19H5V15H3Z',
  boot: 'M4 3H13V8H11V10H15V12H13V14H18V16H22V21H3V17H5V10H4ZM5 17V19H20V18H10V17Z',
  bolt: 'M11 1H21L15 10H22L5 24L10 14H3Z',
  star: 'M12 1L16 8L24 9L18 15L19 23L12 19L5 23L6 15L0 9L8 8Z',
  sound:
    'M2 9H6V7H8V5H10V3H12V21H10V19H8V17H6V15H2ZM15 8H17V10H19V14H17V16H15V14H17V10H15ZM18 4H20V6H22V9H24V15H22V18H20V20H18V18H20V15H22V9H20V6H18Z',
  mute: 'M2 9H6V7H8V5H10V3H12V21H10V19H8V17H6V15H2ZM15 9L17 7L20 10L23 7L25 9L22 12L25 15L23 17L20 14L17 17L15 15L18 12Z',
  full: 'M2 2H10V5H5V10H2ZM14 2H22V10H19V5H14ZM2 14H5V19H10V22H2ZM19 14H22V22H14V19H19Z',
  play: 'M4 3H7V5H10V7H13V9H16V11H19V14H16V16H13V18H10V20H7V22H4Z',
  gear: 'M9 1H15V4H18V3H20V5H22V8H20V10H23V15H20V17H22V19H20V21H17V20H15V23H9V20H7V21H4V19H2V17H4V15H1V10H4V8H2V5H4V3H7V4H9ZM10 8V10H8V14H10V16H14V14H16V10H14V8Z',
  cup: 'M5 2H19V4H23V12H21V14H17V16H14V19H18V22H6V19H10V16H7V14H3V12H1V4H5ZM3 6V11H6V6ZM18 6V11H21V6Z',
  back: 'M3 9H6V6H9V3H12V9H22V15H12V21H9V18H6V15H3V13H1V11H3Z',
  game: 'M4 5H20V7H22V11H24V20H19V18H17V16H7V18H5V20H0V11H2V7H4ZM5 8V10H3V12H5V14H7V12H9V10H7V8ZM14 11V13H16V11ZM18 8V10H20V8Z',
  pause: 'M5 4H10V20H5ZM14 4H19V20H14Z',
}
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 25 24" class="icon"><path fill="currentColor" fill-rule="evenodd" d="' +
    icons[name] +
    '"/></svg>'
  )
}
