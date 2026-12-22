import type { arenas } from '../core/content.ts'
import type { Instrument, Instruments } from './instruments.ts'

export type Track = 'menu' | (typeof arenas)[number]['image']
export type Mix = 'normal' | 'danger' | 'pause' | 'intro' | 'outro'
type Score = {
  bpm: number
  swing: number
  lead: Instrument
  backing: Instrument
  // MIDI bass note followed by the upper voicing. Each row lasts a bar.
  chords: number[][]
  kick: number[]
  bass: number[]
  stabs: number[]
  // Each pair is a sixteenth-note position and an absolute MIDI pitch.
  melody: number[][][]
}

const scores: Record<Track, Score> = {
  menu: {
    bpm: 105,
    swing: 0.15,
    lead: 'electric',
    backing: 'keys',
    chords: [
      [38, 53, 60, 64, 69],
      [34, 53, 57, 62, 65],
      [41, 52, 57, 60, 67],
      [36, 52, 55, 62, 67],
    ],
    kick: [0, 6, 9, 11],
    bass: [0, 3, 6, 10, 14],
    stabs: [0, 7, 10],
    melody: [
      [
        [2, 69],
        [5, 72],
        [6, 74],
        [10, 76],
        [13, 74],
      ],
      [
        [1, 72],
        [4, 69],
        [8, 65],
        [11, 69],
      ],
      [
        [2, 67],
        [5, 69],
        [6, 72],
        [10, 76],
        [12, 79],
      ],
      [
        [0, 76],
        [3, 74],
        [6, 72],
        [12, 67],
        [14, 64],
      ],
    ],
  },
  bar: {
    bpm: 121,
    swing: 0.085,
    lead: 'nylon',
    backing: 'nylon',
    chords: [
      [33, 52, 57, 60, 67],
      [31, 55, 59, 62, 67],
      [41, 53, 57, 60, 64],
      [40, 52, 56, 59, 65],
    ],
    kick: [0, 3, 8, 11],
    bass: [0, 6, 8, 11, 14],
    stabs: [2, 5, 10, 14],
    melody: [
      [
        [0, 76],
        [3, 72],
        [5, 71],
        [6, 69],
        [9, 72],
        [12, 76],
        [15, 77],
      ],
      [
        [0, 79],
        [4, 74],
        [6, 71],
        [10, 67],
        [13, 71],
        [14, 74],
      ],
      [
        [0, 77],
        [3, 76],
        [4, 74],
        [6, 72],
        [10, 69],
        [12, 72],
        [14, 74],
      ],
      [
        [0, 76],
        [4, 71],
        [6, 68],
        [9, 69],
        [10, 68],
        [12, 64],
      ],
    ],
  },
  islantilla: {
    bpm: 111,
    swing: 0.12,
    lead: 'steel',
    backing: 'keys',
    chords: [
      [36, 52, 55, 59, 62],
      [33, 52, 55, 60, 64],
      [38, 53, 57, 60, 64],
      [31, 53, 57, 59, 62],
    ],
    kick: [0, 7, 10],
    bass: [0, 3, 7, 10, 13],
    stabs: [2, 6, 10, 14],
    melody: [
      [
        [0, 76],
        [3, 79],
        [6, 81],
        [10, 79],
        [11, 76],
        [14, 74],
      ],
      [
        [1, 72],
        [4, 69],
        [10, 72],
        [13, 76],
      ],
      [
        [0, 77],
        [3, 81],
        [6, 84],
        [9, 81],
        [12, 77],
      ],
      [
        [2, 79],
        [5, 76],
        [7, 74],
        [10, 71],
        [14, 74],
      ],
    ],
  },
  colombinas: {
    bpm: 136,
    swing: 0.05,
    lead: 'brass',
    backing: 'nylon',
    chords: [
      [38, 53, 57, 62, 65],
      [34, 53, 58, 62, 65],
      [36, 52, 55, 60, 64],
      [33, 52, 55, 61, 64],
    ],
    kick: [0, 6, 8, 14],
    bass: [0, 4, 6, 8, 12, 15],
    stabs: [3, 6, 11, 14],
    melody: [
      [
        [0, 69],
        [2, 69],
        [3, 74],
        [6, 77],
        [11, 76],
        [14, 74],
      ],
      [
        [0, 70],
        [3, 74],
        [6, 77],
        [8, 77],
        [11, 74],
      ],
      [
        [0, 67],
        [2, 67],
        [3, 72],
        [6, 76],
        [10, 74],
        [12, 72],
      ],
      [
        [0, 69],
        [3, 67],
        [6, 64],
        [10, 69],
        [12, 73],
        [14, 76],
      ],
    ],
  },
  malpica: {
    bpm: 148,
    swing: 0,
    lead: 'rave',
    backing: 'brass',
    chords: [
      [35, 54, 59, 62, 66],
      [35, 54, 59, 62, 69],
      [31, 55, 59, 62, 66],
      [33, 52, 57, 61, 64],
    ],
    kick: [0, 4, 8, 12],
    bass: [2, 3, 6, 7, 10, 11, 14, 15],
    stabs: [1, 7, 13],
    melody: [
      [
        [0, 71],
        [3, 78],
        [6, 83],
        [10, 81],
        [12, 78],
      ],
      [
        [2, 74],
        [5, 78],
        [8, 71],
        [11, 69],
        [14, 71],
      ],
      [
        [0, 71],
        [3, 74],
        [6, 79],
        [10, 78],
        [13, 74],
      ],
      [
        [2, 73],
        [5, 76],
        [8, 81],
        [11, 76],
        [14, 73],
      ],
    ],
  },
}

export class Music {
  private instruments: Instruments
  private filter: BiquadFilterNode
  private level: GainNode
  private track?: Track
  private mix?: Mix
  private bus!: GainNode
  private step = 0
  private next = 0
  constructor(output: GainNode, instruments: Instruments) {
    this.instruments = instruments
    this.filter = output.context.createBiquadFilter()
    this.filter.Q.value = -3
    this.level = output.context.createGain()
    this.filter.connect(this.level).connect(output)
  }
  update(track: Track, mix: Mix) {
    const ctx = this.level.context,
      now = ctx.currentTime
    if (track !== this.track) {
      // Fade even the echoes already queued for the previous scene.
      if (this.bus) this.bus.gain.setTargetAtTime(0, now, 0.045)
      this.bus = ctx.createGain()
      this.bus.connect(this.filter)
      this.bus.gain.setValueAtTime(0.35, now)
      const trim = { menu: 0.94, bar: 0.94, islantilla: 0.94, colombinas: 0.87, malpica: 0.62 }
      this.bus.gain.linearRampToValueAtTime(trim[track], now + 0.22)
      this.track = track
      this.next = now + 0.045
      this.step = 0
    }
    if (mix !== this.mix) {
      this.mix = mix
      const gain = { normal: 1, danger: 1, pause: 0.46, intro: 0.68, outro: 0.23 }[mix]
      this.level.gain.setTargetAtTime(gain, now, 0.065)
      this.filter.frequency.setTargetAtTime(
        mix === 'pause' ? 780 : mix === 'intro' ? 3400 : 15500,
        now,
        0.08,
      )
    }
    const score = scores[track]
    const unit = 15 / score.bpm
    // Drop missed subdivisions after stalls, never replay a backlog in one frame.
    if (this.next < now) {
      const skip = Math.ceil((now - this.next) / unit)
      this.step += skip
      this.next += skip * unit
    }
    while (this.next < now + 0.15) {
      const at = this.next + (this.step % 2 ? score.swing * unit : 0)
      this.arrange(track, score, this.step, at, unit, mix === 'danger')
      this.next += unit
      this.step++
    }
  }
  private arrange(track: Track, score: Score, step: number, at: number, unit: number, danger: boolean) {
    const i = step % 16,
      bar = Math.floor(step / 16) % 16,
      index = bar % 4
    const chord = score.chords[index]
    const rave = track === 'malpica',
      beach = track === 'islantilla'
    const fill = index === 3 && i >= 12
    const breakdown = !danger && ((bar === 7 && i >= 8) || bar === 8)
    const play = (
      voice: Instrument,
      volume: number,
      note?: number,
      length?: number,
      pan = 0,
      delay = 0,
    ) => this.instruments.play(this.bus, at + delay, voice, volume, note, length, pan)

    if (!breakdown && (score.kick.includes(i) || (danger && i === 10)))
      play(rave ? 'stomp' : 'kick', rave ? 0.55 : 0.49, rave ? 36 : 37)
    if (i === 0 && bar % 4 === 0 && bar !== 0) {
      play('hat', 0.18, 47, 0.4, 0.32)
      play('swish', 0.13, 52, 0.28, -0.38)
    }
    if (i % 8 === 4 && !breakdown) {
      if (!rave) play('snare', beach ? 0.19 : 0.28, beach ? 41 : 38)
      play('clap', track === 'bar' || rave ? 0.25 : 0.13, 39 + (bar % 2), undefined, 0.16, 0.009)
    }
    if (fill && (i === 15 || (i === 14 && (danger || bar % 8 === 7))))
      play('snare', i === 15 ? 0.17 : 0.11, 42 - (i - 14) * 4, 0.11, i === 14 ? -0.22 : 0.22)
    if (i % 2 === 0 || danger || (bar % 4 === 2 && i % 4 === 3)) {
      const accent = i % 4 === 2
      play(
        'hat',
        accent ? (rave ? 0.18 : 0.116) : 0.064,
        accent ? 40 : 44,
        accent ? 0.19 : 0.042,
        accent ? -0.34 : 0.32,
      )
    }
    if ((beach || track === 'bar') && [3, 7, 10, 13, 15].includes(i))
      play('conga', i === 10 ? 0.2 : 0.13, i === 7 || i === 13 ? 55 : 49, 0.19, -0.3)
    if (track === 'colombinas' && (i === 3 || i === 10 || i === 15)) play('clap', 0.16, 43, 0.14, -0.31)

    if (!breakdown && score.bass.includes(i)) {
      const pickup = i >= 14 && index % 2 === 1
      const note = pickup
        ? score.chords[(index + 1) % 4][0] - 1
        : chord[0] + (i === 6 || i === 7 || i === 12 ? 7 : i === 3 || i === 11 ? 12 : 0)
      const span = (score.bass.find((pos) => pos > i) ?? 16) - i
      play(
        rave ? 'acid' : 'bass',
        rave ? 0.34 : note >= 43 ? 0.29 : 0.4,
        note,
        Math.min(3.2, span) * unit,
      )
    }
    if (score.stabs.includes(i) || (breakdown && i === 0)) {
      for (let k = 1; k < chord.length; k++)
        play(
          score.backing,
          rave ? 0.056 : 0.127,
          chord[k],
          unit * (breakdown ? 7 : track === 'menu' ? 5 : 1.8),
          (k - 2.5) * 0.24,
          (track === 'bar' && i === 5 ? 5 - k : k) * (score.backing === 'nylon' ? 0.009 : 0.003),
        )
    }
    // Let the arpeggios take over for four bars before the final refrain.
    const answer = bar >= 8 && bar < 12
    if ((answer || danger || (bar >= 4 && bar < 8)) && i % 4 === 2) {
      const part = [1, 3, 2, 4][Math.floor(i / 4)]
      play(
        rave ? 'acid' : 'keys',
        answer ? 0.22 : 0.12,
        chord[part] + (rave ? -12 : 12),
        2.4 * unit,
        -0.36,
      )
    }
    if (answer || (bar % 8 === 5 && i < 10) || breakdown) return
    const phrase = score.melody[index]
    const n = phrase.findIndex(([pos]) => pos === i)
    if (n < 0) return
    const note = phrase[n][1]
    const length = Math.min(5, (phrase[n + 1]?.[0] ?? 16) - i) * unit
    const level = { menu: 0.31, bar: 0.32, islantilla: 0.38, colombinas: 0.18, malpica: 0.245 }
    play(score.lead, level[track], note, length, 0.09)
    play(score.lead, 0.062, note + 0.06, length, -0.46, 3 * unit)
    if ((danger || bar >= 12) && n % 2 === 0) play('keys', 0.14, note - 12, length, 0.4)
  }
}
