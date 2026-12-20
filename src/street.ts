import { arenas, clamp } from './content.ts'

type Stage = (typeof arenas)[number]['image']
type Pen = CanvasRenderingContext2D
type Sheet = HTMLImageElement | HTMLCanvasElement
const ink = '#20162f',
  cream = '#fff1cb',
  gold = '#ffcb44'
const tau = Math.PI * 2
const balconies = [48, 337, 546]
const catSizes = [42, 35, 30, 40]
const lines = {
  bar: [
    [
      '¡Devuelve la dentadura, cabrón!',
      '¡Ese gato se ha llevao mi marcapasos!',
      '¡Suelta la gamba, que son 18 euros!',
    ],
    ['¡Dos cañas pa la viuda!', '¡El pésame va sin tapa!', '¡El del entierro se ha ido sin pagar!'],
    ['SE TRASPASA', 'MENÚ DEL DÍA', 'HOY HAY FÚTBOL'],
  ],
  islantilla: [
    ['FUNERARIA LA PUNTILLA', 'ALQUILER DE NICHOS', 'CREMATORIO COSTA DE LA LUZ'],
    ['¡Ese es el puto socorrista!', '¡Y decía que hiciera el muerto!', '¡Se ha llevao la bandera roja!'],
    ['¡Pepe, que eso era la urna!', '¡La de cenizas era la otra!', '¡Coño, otra vez el abuelo!'],
  ],
  colombinas: [
    ['¡La vuelta se paga si vuelves!', '¡Próxima parada, el tanatorio!', '¡La ITV también da miedo!'],
    ['¡El abuelo quería vistas!', '¡Suelta los globos, Manolo!', '¡Le tocó el viaje en la tómbola!'],
    ['¡La pólvora era del abuelo!', '¡Coño, la última voluntad de Paco!', '¡Eso no eran los petardos!'],
  ],
  malpica: [
    ['¡Hostia, si ya venía colocado!', '¡Este hígado no nos vale!', '¡Devuélvelo, que es el DJ!'],
    ['¡Ha pitado hasta el pino!', '¡El que tenga pulso, que ayude!', '¡Siete mandíbulas sin reclamar!'],
    [
      '¡El de la pulsera lleva frío dos días!',
      '¡Baja el bombo, que no oigo el desfibrilador!',
      '¡El after es en el tanatorio!',
    ],
  ],
}
const replies = {
  bar: [
    'El dueño está en el bote de las propinas',
    'Ensaladilla del martes. Hoy es lunes.',
    'El desfibrilador lo tiene el Betis',
  ],
  plane: [
    'Hoy te recogemos en la playa',
    'Primera línea. Para toda la vida.',
    'Vuelve de la playa hecho cenizas',
  ],
}

function sprite(
  c: Pen,
  sheet: Sheet,
  index: number,
  x: number,
  y: number,
  size: number,
  angle = 0,
  dir = 1,
) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  c.rotate(angle)
  c.drawImage(
    sheet,
    (index % 4) * 112,
    Math.floor(index / 4) * 112,
    112,
    112,
    -size / 2,
    -size / 2,
    size,
    size,
  )
  c.restore()
}
function shadow(c: Pen, x: number, y: number, radius: number) {
  c.fillStyle = '#21122e64'
  c.beginPath()
  c.ellipse(x, y, radius, 3, 0, 0, tau)
  c.fill()
}
function wire(c: Pen, x: number, y: number, x2: number, y2: number, color = ink) {
  c.strokeStyle = color
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}
// Small inked lettering belongs to the speaker, never to the screen.
function shout(c: Pen, line: string, x: number, y: number, fade: number) {
  if (fade <= 0 || !line) return
  c.save()
  c.globalAlpha *= fade
  c.font = 'italic 900 12px Arial'
  const w = Math.min(205, Math.ceil(c.measureText(line).width) + 10)
  const margin = 320 - c.canvas.width / 4 + w / 2 + 8
  c.translate(clamp(x, margin, 640 - margin), y + (1 - fade) * 5)
  c.lineJoin = 'round'
  c.lineWidth = 3.8
  c.strokeStyle = '#21142def'
  c.fillStyle = '#fff2ca'
  c.strokeText(line, 0, 3, w)
  c.fillText(line, 0, 3, w)
  c.restore()
}

// The cloth trails behind the tow line. The writing stays upright on both passes.
function banner(c: Pen, title: string, sub: string, x: number, y: number, dir: number, t: number) {
  const fall = 4 + 2 * Math.sin(t * 2)
  wire(c, x - 25 * dir, y, x - 50 * dir, y - 10 + fall)
  wire(c, x - 25 * dir, y, x - 50 * dir, y + 12 + fall)
  c.save()
  c.translate(x - 50 * dir, y + fall)
  c.rotate(dir * 0.035 * Math.sin(t * 2.7))
  c.beginPath()
  c.moveTo(0, -12)
  c.quadraticCurveTo(-85 * dir, -9, -166 * dir, -12)
  c.lineTo(-160 * dir, 1)
  c.lineTo(-166 * dir, 14)
  c.quadraticCurveTo(-85 * dir, 17, 0, 13)
  c.closePath()
  c.fillStyle = '#ffecc2'
  c.strokeStyle = '#583647'
  c.stroke()
  c.fill()
  c.font = '900 10px Arial'
  c.fillStyle = '#ab3027'
  c.fillText(title, -79 * dir, 0, 151)
  c.fillStyle = '#342647'
  c.font = 'italic 900 10px Arial'
  c.fillText(sub, -79 * dir, 11, 151)
  c.restore()
}

// The menu unrolls inside the existing wooden sign, above the awning.
function menu(c: Pen, title: string, sub: string, t: number) {
  const drop = smooth((t - 0.25) / 1.15) * (1 - smooth((t - 5.5) / 1.15))
  c.save()
  c.translate(440, 104)
  c.beginPath()
  c.rect(-124, 0, 248, 30)
  c.clip()
  c.translate(0, -30 * (1 - drop))
  c.fillStyle = '#62212a'
  c.fillRect(-124, 0, 248, 30)
  c.fillStyle = '#2e3429'
  c.fillRect(-121, 0, 242, 28)
  c.fillStyle = '#d99c44'
  c.fillRect(-121, 27, 242, 2)
  c.font = '900 11px Georgia'
  c.fillStyle = gold
  c.fillText(title, 0, 11, 220)
  c.fillStyle = cream
  c.font = 'italic 700 12px Georgia'
  c.fillText(sub, 0, 24, 222)
  c.restore()
}

function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color + '64')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function smooth(t: number) {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

// Low-contrast motion follows the landmarks in both editions of each painting.
export function scenery(c: Pen, stage: Stage, time: number, mix: number, flashes: boolean) {
  const t = time / 1000,
    width = c.canvas.width / 2
  c.save()
  if (stage === 'bar') {
    // Petals from the geraniums, carried out into the street.
    for (let i = 0; i < 18; i++) {
      const fall = (i * 0.67 + t * (0.12 + (i % 4) * 0.019)) % 1
      const x = balconies[i % 3] + Math.sin(t * 2 + i) * 13 + 60 * fall + Math.cos(i) * 20
      c.globalAlpha = 0.9 * Math.sin(Math.PI * fall)
      c.fillStyle = i % 2 ? '#f52242' : '#ff8583'
      c.fillRect(Math.round(x), Math.round(83 + fall * 203), 2 + 2 * Math.cos(i + 5 * t), 3)
    }
    // Steam rising from the open kitchen.
    for (let i = 0; i < 12; i++) {
      const s = (t * 0.45 + i / 12) % 1
      c.globalAlpha = 0.4 * (1 - s)
      c.fillStyle = cream
      c.fillRect(446 + Math.sin(7 * s + t * 3) * 4, 212 - s * 39, 3 + 6 * s, 3)
    }
  } else if (stage === 'islantilla') {
    // A parasail tacks above the horizon.
    const x = 299 + 128 * Math.sin(t * 0.19),
      y = 131 + 9 * Math.sin(t * 0.8)
    c.globalAlpha = 0.83
    c.translate(x, y)
    c.rotate(0.15 * Math.cos(t * 1.6))
    for (let i = -1; i <= 1; i++) wire(c, 0, 18, i * 12, 0, '#2c3668')
    for (let i = -4; i <= 4; i++) {
      c.fillStyle = i % 2 ? '#ff4647' : '#ffe485'
      c.fillRect(i * 3 - 1, Math.round(-7 + 0.4 * i * i), 3, 6)
    }
    c.fillStyle = ink
    c.fillRect(-1, 15, 3, 7)
    c.fillRect(-3, 19, 3, 2)
  } else if (stage === 'malpica') {
    // The party winds down at sunrise. The last sleepers still snore.
    for (let i = 0; i < Math.ceil(width / 98); i++) {
      const x = 320 - width / 2 + 48 + i * 98
      const s = (t * 0.55 + i * 0.37) % 1
      c.globalAlpha = Math.sin(s * Math.PI) * mix * 0.92
      if (mix) {
        c.font = '900 ' + (8 + Math.round(s * 8)) + 'px Arial'
        c.fillStyle = cream
        c.fillText('Z', x + 8 * Math.sin(s * 5), 167 - 52 * s)
      }
      if (!flashes || mix === 1) continue
      c.globalAlpha = (1 - mix) * 0.65
      c.fillStyle = i % 2 ? '#8cff51' : '#ff73e4'
      const y = 129 + 12 * Math.sin(t * 5 + i)
      wire(c, x, y, x + 8 * Math.cos(t * 5 + i), y - 13, c.fillStyle)
      c.fillRect(x + 8 * Math.cos(t * 5 + i) - 1, y - 14, 3, 3)
    }
  } else {
    // A little fishing boat crosses the gap between the pier railings.
    const s = (t / 16) % 1
    const x = 265 + 146 * s,
      y = 207 + 1.25 * Math.sin(t * 4)
    c.beginPath()
    c.rect(280, 190, 122, 36)
    c.clip()
    c.fillStyle = '#ffce7959'
    for (let j = 0; j < 7; j++) c.fillRect(x - 14 - j * 4, y + 2 * Math.sin(t * 7 + j), 3, 1)
    c.fillStyle = ink
    c.fillRect(x - 13, y - 4, 26, 4)
    c.fillRect(x - 10, y, 19, 2)
    c.fillRect(x - 7, y - 10, 13, 6)
    c.fillRect(x - 4, y - 15, 1, 6)
    c.fillStyle = gold
    c.fillRect(x - 4, y - 15, 2, 2)
    c.fillRect(x - 5, y - 9, 4, 3)
    c.fillRect(x + 1, y - 9, 4, 3)
    c.fillRect(x - 11, y - 3, 23, 1)
    c.globalAlpha = 0.5
    for (let i = 0; i < 4; i++) c.fillRect(x + Math.sin(i + t * 5) * 4 - 4, y + 4 + i * 3, 8 - i, 1)
  }
  c.restore()
}

function abduction(c: Pen, sheet: Sheet, t: number, x: number, line: string, voice: number) {
  const arrive = smooth(t / 1.45),
    depart = smooth((t - 5.3) / 1.55)
  const lift = smooth((t - 1.6) / 1.5)
  const drop = clamp((t - 4.1) / 0.8, 0, 1)
  const bounce = clamp((t - 4.9) / 0.65, 0, 1)
  const y = 209 - 116 * lift * (1 - drop * drop) - Math.sin(Math.PI * bounce) * 13
  const beam = smooth((t - 1.1) * 3) * (1 - smooth((t - 4) * 4))
  const height = 88 + 4 * Math.sin(t * 4)
  shadow(c, x, 243, 21 * (1 - lift * (1 - drop)))
  if (beam) {
    c.save()
    c.globalAlpha *= beam
    const column = c.createLinearGradient(x, height, x, 244)
    column.addColorStop(0, '#a8fffebd')
    column.addColorStop(1, '#52dce61a')
    c.fillStyle = column
    c.beginPath()
    c.moveTo(x - 9, height)
    c.lineTo(x + 9, height)
    c.lineTo(x + 38, 244)
    c.lineTo(x - 38, 244)
    c.fill()
    halo(c, x, 232, 31, '#70fadb')
    c.fillStyle = '#c2ffdb'
    for (let i = 0; i < 17; i++)
      c.fillRect(x + Math.sin(7 * i) * 17, 240 - ((i * 71 + t * 80) % 133), 2, 2)
    c.restore()
  }
  const scale = 1 - lift * (1 - drop)
  if (t < 3.1 || t > 4.1)
    sprite(
      c,
      sheet,
      24 + (Math.floor(t * 7) % 4),
      x,
      y + 2 * Math.cos(t * 23),
      71 * scale,
      0.12 * Math.sin(t * 7),
    )
  sprite(
    c,
    sheet,
    13,
    x + (x < 320 ? -1 : 1) * (c.canvas.width / 4 - 120) * (1 - arrive + depart),
    height,
    76,
    0.07 * Math.sin(t * 4),
  )
  shout(c, line, x, 123, voice * smooth((t - 2.85) / 0.38))
}

// One muted palette per venue keeps white highlights below those of the fighters.
const tint = { bar: '#bf59302e', islantilla: '#ffe39929', colombinas: '#55248939', malpica: '#89278436' }
function palette(atlas: HTMLImageElement, stage: Stage) {
  const layer = document.createElement('canvas')
  layer.width = atlas.naturalWidth
  layer.height = atlas.naturalHeight
  const pen = layer.getContext('2d')!
  pen.drawImage(atlas, 0, 0)
  pen.globalCompositeOperation = 'source-atop'
  pen.fillStyle = tint[stage]
  pen.fillRect(0, 0, layer.width, layer.height)
  return layer
}

// Special shell over the river. Its stars trace a skull before drifting into the water.
const skull = [
  '   *****   ',
  ' **     ** ',
  ' *       * ',
  '*  ** **  *',
  '*  ** **  *',
  ' *   *   * ',
  '  **   **  ',
  '   * * *   ',
  '   *****   ',
].flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '*' ? [{ x: x - 5, y: y - 4 }] : [])))

function shell(c: Pen, t: number, flashes: boolean) {
  const y = 170 - 72 * smooth(t / 1.8)
  if (t < 1.8) {
    c.fillStyle = gold
    c.fillRect(321, y, 2, 4)
    if (flashes) halo(c, 322, y, 8, '#ff934e')
    return
  }
  const spread = smooth((t - 1.8) / 0.85),
    fall = smooth((t - 3.4) / 2.4)
  c.save()
  c.globalAlpha *= 1 - fall
  if (flashes) halo(c, 322, 98, 68, '#ff6654')
  for (let i = 0; i < skull.length; i++) {
    const star = skull[i]
    const x = 322 + star.x * 6 * spread + fall * Math.sin(5 * i) * 11
    const py = y + star.y * 6 * spread + fall * (24 + (i % 11) * 3)
    c.fillStyle = '#ff6938'
    c.fillRect(x - 2, py - 2, 5, 5)
    c.fillStyle = cream
    c.fillRect(x - 1, py - 1, 3, 3)
    if (i % 3 === 0) c.fillRect(x, 199 + i * 0.74, 5, 1)
  }
  c.restore()
}

// Clock and shuffle are local to the renderer. No timers, simulation events or rollback snapshots.
export class Street {
  private age = -1.2
  private event = -1
  private variant = 0
  private direction = 1
  private duration = 0
  private queue: number[] = []
  private previous = -1
  private last = [-1, -1, -1]
  private round = 1
  private voice = 1
  private stage?: Stage
  private sheet?: HTMLCanvasElement

  advance(seconds: number, round = 1, quiet = false) {
    this.voice = clamp(this.voice + (quiet ? -5 : 3) * seconds, 0, 1)
    // Keep the shuffle between rounds, but don't resume a half-finished scene.
    if (this.round !== round) {
      this.round = round
      this.age = -1.2
      this.event = -1
      this.duration = 0
    }
    this.age += seconds
    if (this.age >= this.duration) {
      if (this.event !== -1) {
        this.age = -2.4 - Math.random() * 2.8
        this.duration = 0
        this.event = -1
        return
      }
      if (!this.queue.length) {
        const first =
          this.previous < 0
            ? Math.floor(Math.random() * 3)
            : (this.previous + 1 + Math.floor(Math.random() * 2)) % 3
        const step = Math.random() < 0.5 ? 1 : 2
        this.queue.push(first, (first + step) % 3, (first + 2 * step) % 3)
      }
      this.event = this.queue.shift()!
      this.previous = this.event
      this.variant =
        (this.last[this.event] + 1 + Math.floor(Math.random() * (this.last[this.event] < 0 ? 3 : 2))) % 3
      this.last[this.event] = this.variant
      this.direction = Math.random() < 0.5 ? 1 : -1
      this.duration = 7
    }
  }

  draw(c: Pen, atlas: HTMLImageElement, stage: Stage, mix: number, flashes = true) {
    if (this.event < 0) return
    if (!this.sheet || this.stage !== stage) {
      this.sheet = palette(atlas, stage)
      this.stage = stage
    }
    const sheet = this.sheet
    const t = this.age,
      p = t / this.duration,
      dir = this.direction
    const v = this.variant,
      e = this.event
    const line = lines[stage][e][v]
    const speak = this.voice * smooth((t - 1.25) / 0.45) * (1 - smooth((t - 5.15) / 0.55))
    const span = c.canvas.width / 2
    // Keep the crossing speed at centre similar on all monitors.
    const u = 2 * p - 1
    const x = 320 + dir * u * (449 + (span / 2 - 299) * u * u)
    const side = 320 + dir * 190
    c.save()
    c.textAlign = 'center'
    c.globalAlpha = smooth(t / 0.72) * smooth((this.duration - t) / 0.72)
    const wave = Math.sin(t * 3)
    if (stage === 'bar') {
      if (e === 2) {
        menu(c, line, replies.bar[v], t)
      } else {
        const y = 282
        const bike = e === 0
        const index = bike ? 4 : 16 + (Math.floor(t * 12) % 4)
        const step = bike ? 0.55 * Math.sin(t * 23) : -3.2 * Math.abs(Math.sin(t * 6 * Math.PI))
        const size = bike ? 79 : 88
        if (mix) {
          // A short broken reflection below the tires or the waiter's feet.
          c.save()
          c.globalAlpha *= 0.2 * mix
          c.translate(x, y)
          c.scale(dir, -0.31)
          sprite(c, sheet, index, 0, -size / 2, size)
          c.restore()
        }
        shadow(c, x, y, bike ? 39 : 25)
        if (bike) {
          const cat = x + dir * 80,
            frame = Math.floor(t * 14) % 4
          const stride = 3 * Math.cos(t * 7 * Math.PI)
          shadow(c, cat, y, 18)
          sprite(c, sheet, frame, cat, y - 14 - stride, catSizes[frame], 0, dir)
          if (mix) halo(c, x + dir * 20, y - 41, 15, '#ffb644')
          for (let i = 0; i < 5; i++) {
            const phase = (t * 2 + i / 5) % 1
            c.fillStyle = '#ddc1ab82'
            c.fillRect(x - dir * (39 + phase * 23), y - 13 - phase * 12, 6 - 4 * phase, 4 - 3 * phase)
          }
        }
        sprite(
          c,
          sheet,
          index,
          x,
          y - size * 0.48 + step,
          size,
          bike ? 0 : 0.025 * Math.sin(t * 12),
          dir,
        )
        const inside = smooth((span / 2 - Math.abs(x - 320) - 30) / 72)
        shout(c, line, x, 146, speak * inside)
      }
    } else if (stage === 'islantilla') {
      if (!e) {
        // The aircraft flies behind the straw roof and above the parasol.
        const px = x + dir * 77,
          y = 87 + 4 * Math.sin(t * 1.65)
        c.save()
        c.beginPath()
        c.moveTo(130, 53)
        c.lineTo(163, 110)
        c.lineTo(163, 135)
        c.lineTo(528, 135)
        c.lineTo(528, 117)
        c.lineTo(574, 97)
        c.lineTo(640, 94)
        c.lineTo(710, 112)
        c.lineTo(1000, 112)
        c.lineTo(1000, 40)
        c.lineTo(130, 40)
        c.closePath()
        c.clip()
        sprite(c, sheet, 6, px, y, 58, 0.04 * wave, dir)
        banner(c, line, replies.plane[v], px, y, dir, t)
        c.restore()
      } else if (e === 1) {
        const ski = 307 + dir * (p - 0.5) * 392
        // Disappear into the distance before crossing the dunes or kiosk.
        const scale = 0.54 + 0.46 * Math.sin(p * Math.PI)
        const sy = 178 + 11 * scale + 1.4 * Math.sin(t * 10)
        c.save()
        c.globalAlpha *= smooth((ski - 147) / 33) * smooth((460 - ski) / 44)
        for (let i = 0; i < 16; i++) {
          const s = (i * 0.26 + t * 1.9) % 1
          c.fillStyle = i % 2 ? '#faffec' : '#a3edf4'
          c.fillRect(
            ski - dir * (9 + s * 34) * scale,
            sy - (7 * Math.sin(s * Math.PI) * (i % 4)) / 3,
            3 + (i % 4),
            1.3,
          )
        }
        sprite(c, sheet, 7, ski, sy - 11 * scale, 29 * scale, 0.06 * Math.sin(t * 10), dir)
        c.restore()
        const fin = ski - dir * 52
        c.save()
        c.globalAlpha *= smooth((fin - 147) / 35) * smooth((450 - fin) / 36)
        c.fillStyle = '#354e64'
        c.beginPath()
        c.moveTo(fin - 7 * dir, sy)
        c.lineTo(fin - 6 * dir, sy - 10)
        c.lineTo(fin + 8 * dir, sy)
        c.fill()
        c.fillStyle = '#fff9d2'
        c.fillRect(fin - 8, sy, 17, 1)
        c.restore()
        shout(c, line, dir > 0 ? 537 : 86, dir > 0 ? 141 : 125, speak)
      } else {
        const arc = (p * 6) % 1
        const h = 4 * arc * (1 - arc)
        const bx = 320 + dir * (p - 0.5) * (span + 130)
        shadow(c, bx, 262, 10 - h * 4)
        sprite(c, sheet, 8, bx, 250 - 44 * h, 24, dir * 5 * t)
        const sx = bx - dir * (38 + 7 * Math.cos(t * 2))
        shadow(c, sx, 263, 18)
        sprite(
          c,
          sheet,
          28 + (Math.floor(t * 12) % 4),
          sx,
          234 - 3 * Math.abs(Math.sin(t * 6 * Math.PI)),
          63,
          0,
          dir,
        )
        shout(c, line, 527, 142, speak)
      }
    } else if (stage === 'colombinas') {
      if (!e) {
        const engine = x + dir * 60
        wire(c, engine - dir * 122, 247, engine, 247)
        for (let i = 0; i < 3; i++) {
          const car = engine - dir * 62 * i
          shadow(c, car, 254, 31)
          halo(c, car, 257, 17, '#f59640')
          sprite(c, sheet, i ? 11 : 10, car, 227 + 0.7 * Math.sin(t * 17 + i), 64, 0, dir)
        }
        for (let i = 0; i < 7; i++) {
          const s = (t * 0.9 + i / 7) % 1
          c.fillStyle = '#ffe9f675'
          c.fillRect(engine + dir * (15 - s * 35), 202 - 25 * s, 6 - 4 * s, 5 - 3 * s)
        }
        shout(c, line, engine, 146, speak * smooth((span / 2 - Math.abs(engine - 320) - 20) / 66))
      } else if (e === 1) {
        // The strings rise from the riverside crowd, then sway under load.
        const y = 178 - 273 * p * p
        const bx = dir > 0 ? 393 + 24 * Math.sin(t * 0.8) : 247 - 24 * Math.sin(t * 0.8)
        c.save()
        c.beginPath()
        c.rect(180, 0, 284, 229)
        c.clip()
        sprite(c, sheet, 9, bx, y, 58, 0.09 * wave)
        const swing = 5 * Math.sin(t * 3)
        for (const d of [-1, 1]) wire(c, bx, y + 25, bx + swing + d * 10, y + 32, cream)
        sprite(c, sheet, 20 + (Math.floor(t * 6) % 4), bx + swing, y + 51, 43, 0.12 * wave)
        c.restore()
        shout(c, line, bx - dir * 114, 135, speak)
      } else {
        shell(c, t, flashes)
        shout(c, line, 321, 150, speak * smooth((t - 2.15) / 0.45))
      }
    } else if (!e) {
      abduction(c, sheet, t, side, line, speak)
    } else if (e === 1) {
      const travel = 1 - smooth(t / 1.85) - smooth((t - 5.15) / 1.85)
      const dx = 320 - dir * travel * (span / 2 + 45) + dir * 21 * wave
      const y = 96 + 5 * Math.cos(t * 3)
      if (flashes) {
        c.save()
        c.globalAlpha *= 0.22 * speak
        c.fillStyle = '#b4faff'
        c.beginPath()
        c.moveTo(dx, y + 9)
        c.lineTo(dx + 61 * wave - 45, 228)
        c.lineTo(dx + 61 * wave + 45, 228)
        c.fill()
        c.restore()
      }
      sprite(c, sheet, 15, dx, y, 49, wave * 0.07)
      shout(c, line, dx, 138, speak)
    } else {
      // The DJ lowers a mirror ball on the crossbar between the speaker towers.
      const drop = smooth(t / 1.7) * (1 - smooth((t - 5.3) / 1.7))
      const y = 50 + 85 * drop
      c.save()
      c.beginPath()
      c.rect(248, 70, 152, 138)
      c.clip()
      wire(c, 320, 70, 320, y, '#b0959b')
      if (flashes) halo(c, 320, y, 41, '#8bd3ff')
      sprite(c, sheet, 12, 320, y, 50, wave * 0.09)
      c.restore()
      if (flashes) {
        c.save()
        c.globalAlpha *= drop * 0.55
        for (let i = 0; i < 18; i++) {
          const phase = i * 2.7 + t * 0.85
          c.fillStyle = i % 2 ? '#74fdff' : '#fe71e9'
          c.fillRect(320 + Math.cos(phase) * (96 + i * 10), 164 + Math.sin(phase) * 46, 4, 2)
        }
        c.restore()
      }
      shout(c, line, 320, 170, speak)
    }
    c.restore()
  }
}
