// MIDI root notes for each recorded instrument. Pick the closest note to
// preserve the timbre and attack when transposing across the keyboard.
const recorded = {
  snare: [['snare', 38]],
  conga: [['conga', 48]],
  hat: [
    ['shake', 42],
    ['tamb', 47],
  ],
  bass: [
    ['bassG1', 31],
    ['bassE2', 40],
  ],
  keys: [
    ['pianoC4', 60],
    ['pianoA4', 69],
  ],
  nylon: [
    ['guitarA3', 57],
    ['guitarE4', 64],
    ['guitarC5', 72],
  ],
  electric: [
    ['electricA2', 45],
    ['electricC4', 60],
  ],
  steel: [['xyloG4', 67]],
  brass: [
    ['brassF4', 65],
    ['brassD5', 74],
  ],
  swish: [['swish', 60]],
} as const
const electronic = { kick: 36, stomp: 36, clap: 39, acid: 36, rave: 69 }
export type Instrument = keyof typeof recorded | keyof typeof electronic
const tau = 2 * Math.PI
const { sin, exp, tanh } = Math

function render(ctx: BaseAudioContext, voice: keyof typeof electronic) {
  const length = { kick: 0.43, stomp: 0.42, clap: 0.28, acid: 0.45, rave: 0.78 }[voice]
  const rate = 32000
  const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate)
  const samples = buffer.getChannelData(0)
  const omega = tau * 440 * 2 ** ((electronic[voice] - 69) / 12)
  let low = 0,
    mid = 0,
    last = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      p = omega * t
    const white = Math.random() * 2 - 1
    low += 0.061 * (white - low)
    mid += 0.38 * (white - mid)
    const band = mid - low,
      high = white - last
    last = white
    let value: number
    switch (voice) {
      case 'stomp': {
        const cycle = tau * (49 * t - 2.2 * exp(-68 * t))
        value =
          tanh(3.2 * sin(cycle) + 0.66 * sin(3 * cycle) + 1.1 * band * exp(-240 * t)) * exp(-7.3 * t)
        break
      }
      case 'kick':
        value =
          tanh(
            1.75 * sin(tau * (52 * t - 2.7 * exp(-54 * t) - 0.45 * exp(-430 * t))) +
              0.36 * high * exp(-410 * t),
          ) * exp(-10 * t)
        break
      case 'clap': {
        const burst = t < 0.033 ? exp(-240 * (t % 0.011)) : exp(-22 * (t - 0.033)) * 0.64
        value = (band * 1.6 + high * 0.11) * burst
        break
      }
      case 'acid':
        value =
          tanh(
            1.95 * sin(p + (2.1 * exp(-24 * t) + 0.25) * sin(2 * p)) +
              0.69 * sin(2 * p + 2.9 * exp(-19 * t) * sin(2 * p)),
          ) * exp(-4 * t)
        break
      case 'rave': {
        // Detuned unison with a bright attack and a softer sustained centre.
        const edge = exp(-12 * t)
        value =
          tanh(
            0.59 * (sin(0.991 * p) + sin(p) + sin(1.008 * p)) +
              (0.23 + 0.48 * edge) * (sin(2.01 * p) + sin(3 * p) + 0.53 * sin(5.03 * p)),
          ) * exp(-3.3 * t)
        break
      }
    }
    samples[i] = Math.min(1, t * 1500, (length - t) * 70) * value
  }
  return buffer
}

export class Instruments {
  private cache = new Map<string, AudioBuffer>()
  private bank?: Record<string, string>
  private previous = new Map<string, number>()

  // Never repeat the last take within the same family, even during a combo.
  vary(group: string, count: number) {
    const previous = this.previous.get(group)
    let n = 1 + Math.floor(Math.random() * (previous ? count - 1 : count))
    if (previous && n >= previous) n++
    this.previous.set(group, n)
    return group + n
  }

  play(
    bus: AudioNode,
    at: number,
    voice: Instrument,
    volume: number,
    note?: number,
    duration = Infinity,
    pan = 0,
  ) {
    if (voice in recorded) {
      const choices: readonly (readonly [string, number])[] = recorded[voice as keyof typeof recorded]
      const key = note ?? choices[0][1]
      const [name, root] = choices.reduce((a, b) =>
        Math.abs(key - a[1]) <= Math.abs(key - b[1]) ? a : b,
      )
      this.sample(bus, at, name, volume, 2 ** ((key - root) / 12), duration, pan)
      return
    }
    const synth = voice as keyof typeof electronic
    if (!this.cache.has(synth)) this.cache.set(synth, render(bus.context, synth))
    this.sample(
      bus,
      at,
      synth,
      volume,
      2 ** (((note ?? electronic[synth]) - electronic[synth]) / 12),
      duration,
      pan,
    )
  }

  sample(
    bus: AudioNode,
    at: number,
    name: string,
    volume: number,
    rate = 1,
    duration = Infinity,
    pan = 0,
  ) {
    const ctx = bus.context
    let buffer = this.cache.get(name)
    if (!buffer) {
      // The standalone HTML embeds mono 24 kHz little-endian PCM. Decode only
      // on first use, including the first click before any network can run.
      this.bank ??= JSON.parse(document.getElementById('samples')!.textContent!)
      const pcm = atob(this.bank![name])
      buffer = ctx.createBuffer(1, pcm.length / 2, 24000)
      const out = buffer.getChannelData(0)
      for (let i = 0; i < out.length; i++) {
        const word = pcm.charCodeAt(2 * i) | (pcm.charCodeAt(2 * i + 1) << 8)
        out[i] = ((word << 16) >> 16) / 32768
      }
      this.cache.set(name, buffer)
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.setValueAtTime(volume, at)
    if (duration < buffer.duration / rate) {
      gain.gain.setValueAtTime(volume, at + duration * 0.78)
      gain.gain.linearRampToValueAtTime(0, at + duration)
    }
    source.connect(gain)
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner()
      position.pan.value = pan
      gain.connect(position).connect(bus)
    } else gain.connect(bus)
    source.start(at)
    if (duration < buffer.duration / rate) source.stop(at + duration)
  }
}
