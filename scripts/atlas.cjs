// The first 18 cells have a common order. Character-specific poses follow.
const sharp = require('sharp')
const size = 224
const packSeba = () => packFighter(['seba0','seba1','seba2','seba3','seba6'],'seba','sebaJade')
async function cabaret() {
  await sharp('art/bangkok.png').resize(960, 540).webp({ quality: 92 }).toFile('assets/bangkok.webp')
  // Register each pose on the supporting boot, including the extended kick.
  const source = sharp('art/cabaret.png').ensureAlpha()
  const pieces = []
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const left = [0, 400, 760][col], top = row * 610
      const width = [400, 360, 494][col], height = [589, 1208][row] - top
      const raw = { width, height, channels: 4 }
      const data = await source.clone().extract({ left, top, width, height }).raw().toBuffer()
      for (let i = 0; i < data.length; i += 4) {
        const edge = Math.max(data[i], data[i + 2])
        if (data[i + 1] > edge + 19) data[i + 3] = 0
        data[i + 1] = Math.min(edge, data[i + 1])
      }
      const h = Math.round(height * 0.35)
      const input = await sharp(data, {raw}).resize({height: h}).png().toBuffer()
      const anchor = [175, 550, 906][col]
      pieces.push({input, top: (row + 1) * size - h, left: col * size + 96 - Math.round((anchor-left)*0.35)})
    }
  }
  await sharp({create: { width: size * 3, height: size * 2, channels: 4, background: '#00000000' }})
    .composite(pieces).webp({quality: 97}).toFile('assets/cabaret.webp')
}
function recolor(data, info, primary, heads) {
  const aj = primary === 'aj' || primary === 'ajBed'
  const fede = primary === 'fede', paco = primary === 'paco', emilio = primary === 'emilio'
  const juan = primary === 'juan', churumbel = primary === 'churumbel', lazaro = primary === 'lazaro'
  const coca = primary === 'coca', seba = primary === 'seba', pilar = primary === 'pilar'
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    if (paco) {
      // Recolor the teal trousers and the machine housing, leaving the coat white.
      if (g > r * 1.35 && b > r * 1.5 && b > 28 && g > b * 0.6) {
        data[i] = Math.min(255, b * 1.35)
        data[i + 1] = Math.round(g * 0.52)
        data[i + 2] = Math.min(255, b * 1.22)
      }
      continue
    }
    if (fede) {
      // The alternate strip is violet. Keep the national flag in its original colours.
      const flag = i / 4 % info.width >= 448 && Math.floor(i / 4 / info.width) >= 1568 &&
        Math.floor(i / 4 / info.width) < 1633
      if (!flag && b > r * 1.08 && b > g * 1.04 && b > 80) {
        data[i] = Math.round(b * 0.72)
        data[i + 1] = Math.round(g * 0.36)
        data[i + 2] = Math.min(255, b * 1.07)
      }
      continue
    }
    if (emilio) {
      // Swap the cream cotton for red in mirror matches.
      if (b > 98 && r > 121 && g > r * 0.69 && b > r * 0.64 && b > g * 0.72) {
        data[i] = Math.min(255, b * 1.12)
        data[i + 1] = r * 0.34
        data[i + 2] = g * 0.43
      }
      continue
    }
    if (juan) {
      // Only shift the cool grey fabric. Skin and lip highlights stay warm.
      if (b > g && b >= r * 0.91 && b > 24 && g < 212) {
        const x = (i / 4) % info.width
        const y = Math.floor(i / 4 / info.width)
        const [hx, hy] = heads[Math.floor(y / size) * 3 + Math.floor(x / size)]
        if (((x % size) - hx) ** 2 + ((y % size) - hy) ** 2 < 19 ** 2) continue
        data[i] = Math.round(r * 0.41)
        data[i + 1] = Math.min(255, Math.round(g * 1.24))
        data[i + 2] = Math.min(255, Math.round(b * 1.67))
      }
      continue
    }
    if (lazaro) {
      // Keep the orange backpack and switch the teal shirt in mirror matches.
      if (g > r * 1.17 && b > r * 1.15 && g > b * 0.89 && b > 28) {
        data[i] = Math.min(255, Math.round(b * 1.14))
        data[i + 1] = Math.round(g * 0.56)
        data[i + 2] = Math.min(255, Math.round(b * 1.46))
      }
      continue
    }
    if (coca) {
      if (g > r * 1.5 && b > r * 1.4 && g > b * 0.85 && g > 28) {
        data[i] = Math.min(255, Math.round(g * 1.5))
        data[i + 1] = Math.round(g * 0.43)
        data[i + 2] = Math.round(b * 0.48)
      }
      continue
    }
    if (pilar) {
      if (b > r * 1.16 && b > g * 1.07 && b > 36) {
        data[i] = Math.round(r * 0.6)
        data[i + 1] = Math.min(255, b * 1.35)
        data[i + 2] = Math.min(255, b * 1.1)
      }
      continue
    }
    if (seba) {
      if (b > r * 1.18 && b > g * 1.25 && b > 25) {
        data[i] = Math.round(r * 0.41)
        data[i + 1] = Math.min(255, b * 1.52)
        data[i + 2] = Math.round(b * 1.21)
      }
      continue
    }
    if (aj) {
      if (g > r * 1.4 && g > b * 1.1 && g > 32) {
        data[i] = Math.round(g * 0.89)
        data[i + 1] = Math.round(g * 0.34)
        data[i + 2] = Math.min(255, Math.round(g * 1.32))
      }
      continue
    }
    // Ruby tracksuit for player two. Leave skin, gold and tattoos alone.
    if (churumbel && b > r * 1.14 && b > g * 1.36 && b > 24) {
      data[i] = Math.min(255, b * 1.8)
      data[i + 1] = Math.round(g * 0.56)
      data[i + 2] = Math.round(b * 0.63)
    }
  }
}

// One whole airborne strike per fighter. Register the knuckle at (186,111)
// so the contact stays within the 46px aerial hitbox in either direction.
async function airStrikes() {
  const { roster } = await import('../src/roster.ts')
  const sheet = sharp('art/airStrike.png').ensureAlpha()
  const fistX = [345,742,1133,1537,1920,330,734,1132,1536,1927]
  const fistY = [134,131,129,130,141,503,501,508,506,513]
  const layers = []
  for (let i = 0; i < roster.length; i++) {
    const x = (i%5)*396, y=i<5?0:396
    const width=396, height=396
    const data=await sheet.clone().extract({left:x, top:y, width, height}).raw().toBuffer()
    for(let j=0;j<data.length;j+=4){
      if(Math.min(data[j],data[j+2])-data[j+1]>95) data[j+3]=0
    }
    const scale=[.446,.44,.448,.44,.435,.47,.434,.45,.46,.452][i]
    const w=Math.round(width*scale)
    const raw={width,height,channels:4}
    const input=await sharp(data,{raw}).resize(w).raw().toBuffer()
    const tile={width:w,height:w,channels:4}
    const localX= Math.round(186-(fistX[i]-x)*scale)
    const localY= Math.round(111-(fistY[i]-y)*scale)
    for(let palette=0;palette<2;palette++){
      if (palette) recolor(input,tile,roster[i].id,[[85,33]])
      // Trim the unused border before positioning inside a tile.
      const cropped=await sharp(input,{raw:tile}).extract({left:0,top:0,width:Math.min(w,size-localX),height:Math.min(w,size-localY)}).png().toBuffer()
      layers.push({input:cropped,left:palette*size+localX,top:i*size+localY})
    }
  }
  await sharp({create:{width:size*2,height:size*roster.length,channels:4,background:'#00000000'}})
    .composite(layers).webp({lossless:true}).toFile('assets/airStrike.webp')
}

async function pack() {
  if (process.argv.includes('--arcade') || process.argv.length === 2) {
    await require('./arcade.cjs')(recolor)
    if (process.argv.includes('--arcade')) return
  }
  if(process.argv.includes('--air')||process.argv.length===2){
    await airStrikes()
    if(process.argv.includes('--air'))return
  }
  if (process.argv.includes('--seba')) return packSeba()
  if (process.argv.includes('--fede') || process.argv.length === 2) {
    await sharp('art/fede4.png').resize(384).webp({ quality: 96 }).toFile('assets/fedePortrait.webp')
    await packFighter(['fede0', 'fede1', 'fede2', 'fede3'], 'fede', 'fedeViolet')
    if (process.argv.includes('--fede')) return
  }
  if (process.argv.includes('--paco') || process.argv.length === 2) {
    await sharp('art/paco4.png').resize(256).webp({ quality: 95 }).toFile('assets/pacoPortrait.webp')
    await packFighter(['paco0', 'paco1', 'paco2', 'paco3'], 'paco', 'pacoPlum')
    if (process.argv.includes('--paco')) {
      await sharp('art/cover.png').webp({ quality: 94 }).toFile('assets/cover.webp')
      return
    }
  }
  if (process.argv.includes('--emilio') || process.argv.length === 2) {
    await sharp('art/emilio4.png').resize(256).webp({ quality: 95 }).toFile('assets/emilioPortrait.webp')
    await packFighter(['emilio0', 'emilio1', 'emilio2', 'emilio3'], 'emilio', 'emilioRed')
    if (process.argv.includes('--emilio')) return
  }
  if (process.argv.includes('--juan') || process.argv.length === 2) {
    await sharp('art/juan4.png').resize(256).webp({ quality: 95 }).toFile('assets/juanPortrait.webp')
    await packFighter(['juan0', 'juan1', 'juan2', 'juan3', 'juan5'], 'juan', 'juanBlue')
    if (process.argv.includes('--juan')) return
  }
  if (process.argv.includes('--churumbel') || process.argv.length === 2) {
    await sharp('art/churumbel4.png')
      .resize(256)
      .webp({ quality: 95 })
      .toFile('assets/churumbelPortrait.webp')
    await packFighter(
      ['churumbel0', 'churumbel1', 'churumbel2', 'churumbel3'],
      'churumbel',
      'churumbelRuby',
    )
    if (process.argv.includes('--churumbel')) {
      await sharp('art/cover.png').webp({ quality: 94 }).toFile('assets/cover.webp')
      return
    }
  }
  if (process.argv.includes('--lazaro') || process.argv.length === 2) {
    await cabaret()
    await sharp('art/lazaro4.png').resize(256).webp({ quality: 95 }).toFile('assets/lazaroPortrait.webp')
    await packFighter(['lazaro0', 'lazaro1', 'lazaro2', 'lazaro3'], 'lazaro', 'lazaroViolet')
    if (process.argv.includes('--lazaro')) return
  }
  if (process.argv.includes('--bed')) return packBed()
  if (!process.argv.includes('--pilar')) {
    await sharp('art/coca4.png').resize(256).webp({ quality: 95 }).toFile('assets/cocaPortrait.webp')
    await packFighter(['coca0', 'coca1', 'coca2', 'coca3'], 'coca', 'cocaCoral')
    if (process.argv.includes('--coca')) return
  }
  await sharp('art/pilar4.png').resize(256).webp({ quality: 95 }).toFile('assets/pilarPortrait.webp')
  await packFighter(['pilar0', 'pilar1', 'pilar2', 'pilar3'], 'pilar', 'pilarMint')
  if (process.argv.includes('--pilar')) return
  for (const name of ['bar', 'cover', 'islantilla', 'colombinas']) {
    await sharp('art/' + name + '.png')
      .webp({ quality: 94 })
      .toFile('assets/' + name + '.webp')
  }
  await sharp('art/aj4.png').resize(256).webp({ quality: 95 }).toFile('assets/ajPortrait.webp')
  await packFighter(['aj0', 'aj1', 'aj2', 'aj3'], 'aj', 'ajPurple')
  await packBed()
  await sharp('art/seba4.png').resize(256).webp({ quality: 95 }).toFile('assets/sebaPortrait.webp')
  await packSeba()
  const { data, info } = await sharp('art/seba5.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  for (let j = 0; j < data.length; j += 4) {
    if (magenta(data[j], data[j + 1], data[j + 2])) data[j + 3] = 0
  }
  await sharp(data, { raw: info })
    .resize(88)
    .png({ palette: true, colours: 48 })
    .toBuffer()
    .then((buffer) => sharp(buffer).webp({ lossless: true }).toFile('assets/broker.webp'))
}
const packBed = () => packFighter(['ajBridge', 'ajSneeze'], 'ajBed', 'ajBedPurple')
// Indigo highlights in Seba's haori overlap the looser key used for AJ.
const magenta = (r, g, b) => Math.min(r, b) > Math.max(108, g * 2.2)
// The coat shares purple tones with the backdrop. Only key darker shades
// on the antialiased edge directly next to saturated magenta.
function pacoBackdrop(data, j, stride) {
  const strength = Math.min(data[j], data[j + 2]) - data[j + 1]
  if (strength > 152) return true
  if (strength < 46 || data[j + 1] > 35) return false
  for (const k of [j - 4, j + 4, j - stride, j + stride]) {
    if (Math.min(data[k], data[k + 2]) - data[k + 1] > 152) return true
  }
  return false
}
async function packFighter(sheets, primary, alternate) {
  const paco = primary === 'paco'
  // Preserve the extended springs, raised umbrella and toaster in their own tiles.
  const patentHeights = [
    186, 185, 139, 177, 185, 211, 154, 179, 174, 66, 201, 163, 140, 123, 177, 189, 145, 131, 185, 184,
    177, 189, 172, 174,
  ]
  const patentBounds = [
    [
      [0, 512, 1024, 1536],
      [0, 492, 1024, 1536],
    ],
    [
      [0, 512, 1024, 1536],
      [0, 512, 1024, 1536],
    ],
    [
      [0, 512, 1024, 1536],
      [0, 421, 1022, 1536],
    ],
    [
      [0, 490, 951, 1536],
      [0, 443, 873, 1536],
    ],
  ]
  const juan = primary === 'juan'
  // Juan's first three sources group movement, standing and low palms separately.
  const palmCells = [0, 1, 2, 8, 6, 7, 14, 3, 16, 15, 4, 5, 12, 13, 17, 11, 10, 9]
  // Pixel coordinates at the lower lip in the twelve angry poses.
  const lips = [
    [151, 98],
    [158, 82],
    [154, 84],
    [123, 81],
    [115, 77],
    [125, 85],
    [140, 136],
    [134, 144],
    [98, 77],
    [147, 128],
    [145, 145],
    [129, 69],
  ]
  // Keep the grey hair out of the costume swap. Coordinates follow atlas order.
  const heads = [
    [128, 50],
    [149, 56],
    [130, 102],
    [129, 56],
    [117, 60],
    [112, 52],
    [139, 107],
    [70, 52],
    [120, 55],
    [30, 193],
    [144, 78],
    [143, 78],
    [123, 103],
    [165, 118],
    [125, 47],
    [137, 54],
    [122, 60],
    [139, 103],
    ...lips.map(([x, y]) => [x - 10, y - 22]),
  ]
  const palmHeights = [
    192, 185, 140, 187, 134, 189, 199, 186, 182, 188, 182, 203, 140, 124, 139, 165, 165, 54, 166, 179,
    198, 180, 182, 179, 130, 120, 183, 135, 117, 200,
  ]
  const fede = primary === 'fede'
  const emilio = primary === 'emilio'
  const churumbel = primary === 'churumbel'
  const lazaro = primary === 'lazaro'
  const bed = primary === 'ajBed'
  const aj = primary === 'aj' || bed
  const coca = primary === 'coca'
  const seba = primary === 'seba'
  const pilar = primary === 'pilar'
  const layers = []
  for (const [sheet, name] of sheets.entries()) {
    // Decode each sheet once, then crop the six non-overlapping cells from raw pixels.
    const source = await sharp('art/' + name + '.png')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    if (source.info.width !== 1536 || source.info.height !== 1024)
      throw Error(name + ': expected a 1536x1024 sheet')
    for (let i = 0; i < 6; i++) {
      const row = Math.floor(i / 3)
      // The forward cross extends past the nominal cell boundary.
      const bounds = paco
        ? patentBounds[sheet][row]
        : fede && sheet === 3 && !row
          ? [0, 512, 973, 1536]
          : emilio && sheet === 1 && row
            ? [0, 555, 962, 1536]
            : emilio && sheet === 2 && row
              ? [0, 420, 1006, 1536]
              : juan && sheet === 2 && !row
                ? [0, 480, 1024, 1536]
                : churumbel && sheet === 1 && row
                  ? [0, 512, 996, 1536]
                  : pilar
                    ? [0, 500, sheet === 3 && row ? 970 : 1024, 1536]
                    : aj && sheet === 3 && row
                      ? [0, 480, 964, 1536]
                      : sheet === 2 && aj
                        ? [0, row ? 416 : 470, 1024, 1536]
                        : [0, 512, 1024, 1536]
      const left = bounds[i % 3]
      const split = paco
        ? [485, 505, 500, 498][sheet]
        : emilio
          ? 500
          : fede || juan || churumbel || coca || bed
            ? 512
            : 486
      const { data, info } = await sharp(source.data, { raw: source.info })
        .extract({
          left,
          top: row * split,
          width: bounds[(i % 3) + 1] - left,
          height: row ? 1024 - split : split,
        })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      let l = info.width,
        t = info.height,
        r = 0,
        b = 0
      for (let j = 0; j < data.length; j += 4) {
        const red = data[j],
          g = data[j + 1],
          blue = data[j + 2]
        // The airborne paper plane is rendered separately as a moving projectile.
        const x = (j / 4) % info.width,
          y = Math.floor(j / (info.width * 4))
        const plane = pilar && sheet === 3 && !row && x + left >= 945 && x + left < 1040 && y < 150
        const key = paco
          ? pacoBackdrop(data, j, info.width * 4)
          : aj
            ? Math.min(red, blue) > g * 1.35 && red > 75 && blue > 75
            : magenta(red, g, blue) ||
              ((churumbel || emilio || fede) && red > 68 && blue > 82 && g < 40 && red > blue * 0.72)
        if (key || plane) {
          data[j + 3] = 0
          continue
        }
        // Unify the grey tracksuit across sheets with different amounts of magenta spill.
        if (juan && blue > g * 0.94 && blue > red * 0.60 && g > red * 0.42 && g < 212) {
          const grey = Math.round((red + 2 * g + blue) / 4)
          data[j] = Math.round(grey * 1.01)
          data[j + 1] = Math.round(grey * 0.93)
          data[j + 2] = Math.round(grey * 1.12)
        }
        // Change just the crimson case, before generating both trouser palettes.
        if (
          pilar &&
          red > 94 &&
          red > g * 1.95 &&
          blue > g * 1.13 &&
          blue < red * 0.86 &&
          !(sheet === 3 && i === 5 && x + left > 1310)
        ) {
          data[j] = Math.min(255, red * 1.23)
          data[j + 1] = red * 0.57
          data[j + 2] = red * 0.86
        }
        l = Math.min(l, x)
        t = Math.min(t, y)
        r = Math.max(r, x)
        b = Math.max(b, y)
      }
      if (r < l || b < t) throw Error(name + ' cell ' + i + ': empty sprite')
      const sprite = sharp(data, { raw: info }).extract({
        left: l,
        top: t,
        width: r - l + 1,
        height: b - t + 1,
      })
      // Match the standing AJ sprite first, then lock the wooden frame to one width.
      // Match Lázaro's head size and leg length across the four sheets.
      const cell = sheet * 6 + i
      const slot = juan ? (palmCells[cell] ?? cell) : cell
      const target = seba && sheet === 4
        ? {height: [170,163,188,171,187,172][i], width:220, fit:'inside'}
        : fede
        ? {
            height: [
              188, 192, 139, 188, 188, 207, 151, 181, 178, 62, 202, 149,
              133, 129, 184, 181, 185, 128, 188, 182, 170, 190, 166, 216,
            ][cell],
            width: 220,
            fit: 'inside',
          }
        : paco
          ? { height: patentHeights[cell], width: 222, fit: 'inside' }
          : emilio
            ? {
                height: [
                  195, 191, 148, 190, 195, 211, 154, 183, 187, 86, 218, 139, 145, 124, 187, 193, 166, 135,
                  198, 181, 160, 197, 186, 192,
                ][cell],
                width: 222,
                fit: 'inside',
              }
            : juan
              ? { height: palmHeights[cell], width: 222, fit: 'inside' }
              : churumbel
                ? {
                    height: [
                      188, 188, 140, 177, 190, 202, 151, 179, 174, 58, 204, 131, 136, 137, 182, 188, 157,
                      126, 192, 178, 180, 189, 182, 181,
                    ][sheet * 6 + i],
                  }
                : lazaro
                  ? {
                      height: [
                        207, 206, 151, 207, 207, 214, 150, 192, 207, 48, 207, 178, 143, 134, 199, 204, 166,
                        141, 207, 207, 176, 213, 181, 207,
                      ][sheet * 6 + i],
                    }
                  : bed
                    ? sheet === 0 && i < 3
                      ? { height: [191, 182, 164][i] }
                      : { width: 138 }
                    : { width: Math.min(size, Math.round((r - l + 1) * (pilar ? 0.38 : 0.43))) }
      // Reduce grain on Juan’s original sprites while retaining the fine facial outlines.
      if (juan) sprite.linear([1.04, 1.12, 0.99, 1], [-2, 0, -2, 0])
      const { data: input, info: dim } = await sprite
        .resize(target)
        .png(juan ? { palette: true, colours: 36, dither: 0 } : {})
        .toBuffer({ resolveWithObject: true })
      if (dim.width > size || dim.height > size)
        throw Error(name + ' cell ' + i + ': sprite exceeds tile')
      const pos = {
        left: (slot % 3) * size + Math.floor((size - dim.width) / 2),
        top: (Math.floor(slot / 3) + 1) * size - dim.height,
      }
      layers.push({ input, ...pos })
      if (juan && slot >= 18) {
        const [x, y] = lips[slot - 18]
        // A tiny tongue tip, only a couple of screen pixels below the lip.
        const tip = Buffer.from(
          '<svg width="9" height="7"><path fill="#411021" d="M0 0h8v1h1v5H7v1H3V6H2V4H1V2H0Z"/><path fill="#e7495b" d="M1 1h6v1h1v3H7v1H4V5H3V3H2V2H1Z"/><path fill="#ff9388" d="M3 2h4v2H5V3H3Z"/></svg>',
        )
        layers.push({
          input: tip,
          left: (slot % 3) * size + x - 3,
          top: Math.floor(slot / 3) * size + y - 1,
        })
      }
    }
  }
  const atlas = await sharp({
    create: { width: size * 3, height: size * 2 * sheets.length, channels: 4, background: '#00000000' },
  })
    .composite(layers)
    .png()
    .toBuffer()
  await sharp(atlas)
    .webp({ lossless: true })
    .toFile('assets/' + primary + '.webp')
  const { data, info } = await sharp(atlas).raw().toBuffer({ resolveWithObject: true })
  recolor(data, info, primary, heads)
  await sharp(data, { raw: info })
    .webp({ lossless: true })
    .toFile('assets/' + alternate + '.webp')
}
pack()
