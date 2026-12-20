import type { Settings } from './content.ts'

// Schedule notes on the audio clock, independent of display refresh rate.
export class Sound {
  private ctx?: AudioContext
  private fx?: GainNode
  private song?: GainNode
  private noise?: AudioBuffer
  private next = 0
  private beat = 0
  private riff = 0
  settings: Settings
  combat = false
  constructor(settings: Settings) {
    this.settings = settings
  }
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.fx = ctx.createGain()
      this.song = ctx.createGain()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 6
      limiter.ratio.value = 8
      limiter.attack.value = 0.003
      limiter.release.value = 0.15
      this.fx.connect(limiter)
      this.song.connect(limiter)
      limiter.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate)
      const sample = this.noise.getChannelData(0)
      for (let i = 0; i < sample.length; i++) sample[i] = Math.random() * 2 - 1
      this.sync()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  sync() {
    if (!this.fx || !this.song) return
    const s = this.settings,
      master = s.mute ? 0 : s.sound / 100
    this.fx.gain.value = (master * s.effects) / 100
    this.song.gain.value = (master * s.music) / 100
  }
  suspend() {
    void this.ctx?.suspend()
  }
  private tone(
    bus: GainNode,
    at: number,
    pitch: number,
    end: number,
    length: number,
    volume: number,
    type: OscillatorType | 'noise',
  ) {
    const c = this.ctx!,
      amp = c.createGain()
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.linearRampToValueAtTime(volume, at + 0.006)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
    amp.connect(bus)
    if (type === 'noise') {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(pitch, at)
      if (end > 1) filter.frequency.exponentialRampToValueAtTime(end, at + length)
      source.buffer = this.noise!
      source.connect(filter)
      filter.connect(amp)
      source.start(at)
      source.stop(at + length)
    } else {
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(pitch, at)
      osc.frequency.exponentialRampToValueAtTime(end, at + length)
      osc.connect(amp)
      osc.start(at)
      osc.stop(at + length)
    }
  }
  // An arcade voice made from a lip closure, rounded vowel and nasal tail.
  private boom(bus: GainNode, now: number, duration: number) {
    const ctx = this.ctx!
    const voice = ctx.createOscillator()
    voice.type = 'sawtooth'
    voice.frequency.setValueAtTime(116, now)
    voice.frequency.linearRampToValueAtTime(185, now + 0.048)
    voice.frequency.exponentialRampToValueAtTime(82, now + duration)
    for (const [vowel, nasal, level] of [
      [490, 260, 0.48],
      [920, 730, 0.28],
      [2600, 1600, 0.12],
    ]) {
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.Q.value = 4
      band.frequency.setValueAtTime(vowel, now)
      band.frequency.linearRampToValueAtTime(vowel * 0.85, now + duration * 0.67)
      band.frequency.linearRampToValueAtTime(nasal, now + duration * 0.78)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(level, now + 0.037)
      gain.gain.linearRampToValueAtTime(level * 0.85, now + duration * 0.66)
      gain.gain.linearRampToValueAtTime(nasal === 260 ? 0.38 : 0.01, now + duration * 0.8)
      gain.gain.linearRampToValueAtTime(0, now + duration)
      voice.connect(band).connect(gain).connect(bus)
    }
    voice.start(now)
    voice.stop(now + duration)
    this.tone(bus, now, 690, 130, 0.071, 0.48, 'noise')
    this.tone(bus, now, 142, 39, 0.43, 0.44, 'sine')
  }
  play(name: string, force = 0.7, attack = '', fighter = '') {
    if (!this.ctx || !this.fx || !this.fx.gain.value) return
    const now = this.ctx.currentTime,
      bus = this.fx
    if (name === 'kickDrum') {
      this.tone(bus, now, 255, 42, 0.083, 0.46, 'sine')
      this.tone(bus, now + 0.03, 59, 46, 0.31, 0.36, 'sine')
      this.tone(bus, now + 0.035, 93, 48, 0.23, 0.14, 'sawtooth')
      this.tone(bus, now + 0.16, 8700, 4800, 0.095, 0.19, 'noise')
      this.tone(bus, now + 0.16, 100, 92, 0.14, 0.12, 'square')
      return
    }
    if (name === 'hydraulic') {
      this.tone(bus, now, 74, 128, 0.34, 0.12, 'sawtooth')
      this.tone(bus, now, 460, 3100, 0.24, 0.31, 'noise')
      this.tone(bus, now + 0.14, 115, 37, 0.25, 0.38, 'triangle')
      return
    }
    if (name === 'boom') return this.boom(bus, now, 0.48)
    if (name === 'snap') {
      this.tone(bus, now, 1680, 220, 0.11, 0.26, 'triangle')
      this.tone(bus, now, 3320, 710, 0.09, 0.38, 'noise')
      return
    }
    if (name === 'pour') {
      this.tone(bus, now, 2300, 820, 0.22, 0.15, 'noise')
      for (let i = 0; i < 4; i++)
        this.tone(bus, now + 0.043 * i, 350 + i * 87, 870 + i * 95, 0.066, 0.19, 'sine')
      return
    }
    if (name === 'voiceNote') {
      this.tone(bus, now, 830, 820, 0.11, 0.16, 'sine')
      this.tone(bus, now + 0.055, 1245, 1235, 0.15, 0.12, 'sine')
      return
    }
    if (name === 'arrival') {
      const motif: Record<string, number[]> = {
        fede: [392, 523, 659, 587, 523],
        emilio: [932, 932, 466],
        paco: [392, 659, 784, 1319],
        juan: [196, 147],
        aj: [784, 523, 659],
        coca: [330, 415, 494],
        seba: [554, 831, 1108],
        churumbel: [1047, 1568],
        pilar: [1319, 1319],
        lazaro: [165, 247, 330],
      }
      for (const [i, n] of motif[fighter].entries())
        this.tone(bus, now + i * 0.09, n, n, 0.32, 0.13, 'sine')
      if (fighter === 'emilio') this.play('hydraulic')
      if (fighter === 'lazaro') this.play('drone')
      if (fighter === 'coca') this.tone(bus, now + 0.25, 340, 122, 0.24, 0.31, 'noise')
      if (fighter === 'pilar') this.play('chalk')
      return
    }
    if (name === 'super') {
      this.tone(bus, now, 80, 31, 0.54, 0.42, 'sine')
      this.tone(bus, now, 490, 7000, 0.3, 0.36, 'noise')
      const notes: Record<string, number[]> = {
        churumbel: [147, 196, 293],
        fede: [392, 523, 659, 784, 1047],
        emilio: [147, 294, 587, 1175],
        paco: [523, 784, 1047, 262],
        juan: [196, 233, 294, 392],
        aj: [780, 780, 988],
        coca: [185, 277, 370, 554],
        seba: [440, 554, 659, 988],
        lazaro: [659, 988, 1319, 988],
        pilar: [1175, 880, 1175],
      }
      for (const [i, n] of (notes[fighter] ?? [220, 330, 440]).entries())
        this.tone(bus, now + i * 0.104, n, n, 0.32, 0.14, fighter === 'aj' ? 'sine' : 'triangle')
    } else if (name === 'climax') {
      this.tone(bus, now, 151, 31, 0.52, 0.65, 'sine')
      this.tone(bus, now, 1950, 90, 0.29, 0.49, 'noise')
      if (fighter === 'emilio') {
        this.play('kickDrum')
        this.play('hydraulic')
      }
      if (fighter === 'aj') this.play('sneeze')
      if (fighter === 'seba') this.play('profit')
      if (fighter === 'coca') {
        this.play('trip')
        this.tone(bus, now, 767, 54, 0.78, 0.26, 'triangle')
      }
      if (fighter === 'lazaro') this.play('drone')
      if (fighter === 'pilar') this.play('bell')
      if (fighter === 'churumbel') this.boom(bus, now, 0.79)
    } else if (name === 'drone') {
      for (const hz of [145, 153, 295]) this.tone(bus, now, hz, hz * 2.7, 0.37, 0.056, 'triangle')
      this.tone(bus, now, 530, 1950, 0.3, 0.1, 'noise')
    } else if (name === 'boarding') {
      this.tone(bus, now, 990, 988, 0.175, 0.1, 'sine')
      this.tone(bus, now + 0.095, 742, 740, 0.25, 0.085, 'sine')
    } else if (name === 'bell') {
      for (const delay of [0, 0.15]) {
        this.tone(bus, now + delay, 1175, 1169, 0.45, 0.17, 'sine')
        this.tone(bus, now + delay, 2550, 2542, 0.22, 0.06, 'sine')
      }
    } else if (name === 'chalk') {
      this.tone(bus, now, 3500, 1, 0.09, 0.25, 'noise')
      this.tone(bus, now + 0.05, 1650, 1140, 0.07, 0.05, 'triangle')
    } else if (name === 'smoke') {
      this.tone(bus, now, 840, 1, 0.3, 0.55, 'noise')
      this.tone(bus, now + 0.07, 360, 92, 0.32, 0.18, 'sine')
    } else if (name === 'trip') {
      for (const [i, n] of [196, 294, 370, 587].entries())
        this.tone(bus, now + 0.062 * i, n * 0.67, n * 1.12, 0.43, 0.115, 'sine')
      this.tone(bus, now, 420, 1450, 0.28, 0.21, 'noise')
    } else if (name === 'sniff') {
      this.tone(bus, now, 1280, 3800, 0.14, 0.36, 'noise')
      this.tone(bus, now + 0.04, 306, 105, 0.17, 0.16, 'triangle')
    } else if (name === 'signature') {
      for (const [i, n] of [523, 784, 1046].entries())
        this.tone(bus, now + 0.052 * i, n, n, 0.25, 0.13, 'triangle')
    } else if (name === 'guitar') {
      const root = [110, 130.81, 146.83, 164.81, 220][this.riff++ % 5]
      for (const ratio of [1, 1.5, 2]) {
        this.tone(bus, now, root * ratio * 1.03, root * ratio, 0.43, 0.16, 'sawtooth')
      }
      this.tone(bus, now, 3400, 1, 0.058, 0.28, 'noise')
    } else if (name === 'sneeze') {
      this.tone(bus, now, 1150, 1, 0.12, 0.6, 'noise')
      this.tone(bus, now + 0.07, 3400, 1, 0.28, 0.75, 'noise')
      this.tone(bus, now, 470, 104, 0.25, 0.25, 'triangle')
    } else if (name === 'hit') {
      // Separate the short crack from the low thump. Long bass tails are
      // reserved for heavy blows so fast chains stay articulate.
      const foot = attack === 'kick' || attack === 'heavy'
      const pitch = (0.94 + Math.random() * 0.12) * (foot ? 0.8 : 1)
      const weight = Math.min(1.35, force)
      const body = attack === 'ram' || attack === 'grab'
      this.tone(
        bus,
        now,
        (body ? 128 : 184) * pitch,
        46,
        0.075 + weight * 0.14,
        0.14 + weight * 0.37,
        'sine',
      )
      if (weight > 0.68) {
        this.tone(bus, now + 0.018, 91 * pitch, 38, 0.16 + weight * 0.12, 0.28 * weight, 'sine')
        this.tone(bus, now + 0.036, 540 * pitch, 105, 0.19, 0.29 * weight, 'noise')
      }
      if (fighter === 'paco') {
        // A spring releases and bounces once before the ordinary impact fades.
        this.tone(bus, now, 680, 98, 0.15, 0.19, 'triangle')
        this.tone(bus, now + 0.095, 133, 460, 0.12, 0.12, 'sine')
      }
      if (fighter === 'juan') {
        this.tone(bus, now, 4800, 1700, 0.045, 0.6, 'noise')
        this.tone(bus, now + 0.017, 2300, 620, 0.08, 0.28 + 0.15 * force, 'noise')
        this.tone(bus, now, 320, 68, 0.09 + 0.07 * force, 0.26 + 0.24 * force, 'sine')
        return
      }
      this.tone(
        bus,
        now,
        (body ? 1750 : 3900) * pitch,
        650,
        0.04 + 0.025 * weight,
        0.28 + weight * 0.19,
        'noise',
      )
      this.tone(
        bus,
        now + 0.009,
        (foot ? 820 : 1200) * pitch,
        180,
        0.07 + 0.1 * weight,
        0.29 + weight * 0.24,
        'noise',
      )
      if (attack === 'upper') this.tone(bus, now + 0.012, 600, 2400, 0.13, 0.18, 'noise')
    } else if (name === 'block') {
      this.tone(bus, now, 2600 + 420 * Math.random(), 1200, 0.09, 0.25 + force * 0.4, 'noise')
      this.tone(bus, now, 520, 380, 0.075, 0.11, 'triangle')
      this.tone(bus, now + 0.01, 164, 79, 0.085, 0.09 + force * 0.37, 'sine')
    } else if (name === 'takeoff') {
      this.tone(bus, now, 780, 2900, 0.11, 0.2 * force, 'noise')
      this.tone(bus, now + 0.018, 480, 1150, 0.13, 0.13 * force, 'noise')
    } else if (name === 'land' && attack) {
      // Body contact, fabric dragging, then the softer second tap of the heels.
      this.tone(bus, now, 116, 35, 0.21, 0.54 * force, 'sine')
      this.tone(bus, now, 580, 94, 0.16, 0.63 * force, 'noise')
      this.tone(bus, now + 0.018, 1450, 330, attack === 'heavy' ? 0.26 : 0.16, 0.18 * force, 'noise')
      const heels = now + (attack === 'upper' ? 0.104 : 0.084)
      this.tone(bus, heels, 146, 60, 0.09, 0.19 * force, 'triangle')
      this.tone(bus, heels, 960, 270, 0.08, 0.24 * force, 'noise')
    } else if (name === 'land') {
      // Toe contact, heel thump and a short scrape as the weight settles.
      const heel = now + 0.022
      this.tone(bus, now, 2400, 580, 0.074, 0.29 * force, 'noise')
      this.tone(bus, heel, 135, 42, 0.12 + force * 0.1, 0.36 * force, 'sine')
      this.tone(bus, heel, 550, 170, 0.19, 0.55 * force, 'noise')
      this.tone(bus, heel + 0.035, 1620, 370, 0.16, 0.18 * force, 'noise')
    } else if (name === 'swing' || name === 'throw') {
      this.tone(bus, now, 2000 - force * 670, 280, 0.08 + 0.1 * force, 0.17 + 0.14 * force, 'noise')
      if (name === 'throw') this.tone(bus, now, 670, 140, 0.27, 0.13, 'triangle')
    } else {
      const notes: Record<string, number[]> = {
        goal: [659, 784, 1046],
        coin: [988, 1319],
        profit: [659, 831, 988, 1319, 1976],
        level: [523, 659, 784, 1046, 1568],
        move: [480],
        ok: [523, 784],
        back: [392, 262],
        start: [220, 440, 880],
        finish: [523, 392, 330, 262, 131],
      }
      notes[name]?.forEach((f, i) =>
        this.tone(bus, now + i * 0.08, f, f * 0.98, name === 'move' ? 0.09 : 0.33, 0.15, 'square'),
      )
    }
  }
  update() {
    if (!this.ctx || !this.song || !this.song.gain.value || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime,
      bus = this.song
    if (this.next < now) this.next = now
    const unit = 60 / (this.combat ? 144 : 112) / 4
    while (this.next < now + 0.1) {
      const beat = this.beat++,
        i = beat % 16,
        bar = Math.floor(beat / 16) % 8,
        t = this.next
      const root = [110, 110, 98, 87.31, 110, 130.81, 98, 82.41][bar]
      if ([0, 3, 6, 8, 11, 14].includes(i)) {
        const f = root * (i === 6 || i === 14 ? 1 : 0.5)
        this.tone(bus, t, f, f, 0.29, 0.46, 'triangle')
        this.tone(bus, t, f * 2, f * 2, 0.13, 0.075, 'sawtooth')
      }
      if (i % 8 === 0 || i === 11) this.tone(bus, t, 150, 33, 0.19, 0.45, 'sine')
      if (i % 8 === 4) this.tone(bus, t, 1750, 1, 0.22, 0.32, 'noise')
      if (i % 2 === 0) this.tone(bus, t, 7900, 1, 0.066, 0.16, 'noise')
      const melody = [0, 7, 12, 10, 7, 3, 7, 10, 12, 15, 12, 7, 10, 7, 3, 0]
      if (i % 4 === 2 || i === 0 || i === 13) {
        const f = 220 * 2 ** (melody[(Math.floor(i / 2) + bar * 3) % melody.length] / 12)
        this.tone(bus, t, f, f, 0.34, 0.084, 'square')
        this.tone(bus, t + unit * 2, f * 1.003, f, 0.3, 0.055, 'triangle')
      }
      this.next += unit
    }
  }
}
