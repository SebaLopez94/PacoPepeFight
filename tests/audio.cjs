const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')

// Render the built game's actual Web Audio graph, including both volume buses.
async function check() {
  const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true })
  try {
    const page = await browser.newPage()
    await page.goto(pathToFileURL(path.resolve('PacoPepeFights.html')).href)
    const result = await page.evaluate(async () => {
      const { Sound } = await import('game/audio/audio.ts')
      const { Instruments } = await import('game/audio/instruments.ts')
      const { defaults, arenas } = await import('game/core/content.ts')
      const bank = JSON.parse(document.getElementById('samples').textContent)
      const sampler = new Instruments()
      for (const [family, count] of Object.entries({
        jab: 4,
        punch: 4,
        heavy: 4,
        body: 3,
        block: 3,
        fall: 3,
        swing: 3,
        sole: 2,
        sand: 2,
      })) {
        let last
        for (let i = 0; i < 32; i++) {
          const next = sampler.vary(family, count)
          if (!bank[next] || next === last) throw Error('Invalid sample sequence: ' + next)
          last = next
        }
      }
      // Check every take, including rare character cues, in the standalone file.
      const clips = Object.keys(bank)
      const slot = 4800
      const audition = new OfflineAudioContext(1, clips.length * slot, 24000)
      clips.forEach((name, i) =>
        sampler.sample(audition.destination, (i * slot) / 24000, name, 1, 1, 0.19),
      )
      const pcm = (await audition.startRendering()).getChannelData(0)
      for (const [i, name] of clips.entries()) {
        if (!pcm.subarray(i * slot, (i + 1) * slot).some((v) => Math.abs(v) > 0.001))
          throw Error('Silent take: ' + name)
      }
      const tracks = ['menu', ...arenas.map((a) => a.image)]
      const rate = 44100
      let now = 0
      const end = tracks.length * 4 + 4
      const ctx = new OfflineAudioContext(2, rate * (end + 7), rate)
      Object.defineProperties(ctx, {
        currentTime: { get: () => now },
        state: { get: () => 'running' },
      })
      window.AudioContext = function () {
        return ctx
      }
      const settings = defaults()
      const sound = new Sound(settings)
      sound.unlock()
      for (let frame = 0; frame < tracks.length * 240; frame++) {
        now = frame / 60
        sound.update(tracks[Math.floor(frame / 240)], frame % 240 < 120 ? 'normal' : 'danger')
      }
      for (let frame = 0; frame < 240; frame++) {
        now = end - 4 + frame / 60
        sound.update(tracks.at(-1), frame < 120 ? 'pause' : 'normal')
      }
      now = end
      settings.music = 0
      sound.sync()
      sound.update()
      for (const [t, x] of [
        [1, 40],
        [2, 600],
      ]) {
        now = end + t
        sound.play('hit', 1, 'heavy', 'seba', { x, counter: true })
      }
      now = end + 3
      settings.effects = 0
      sound.sync()
      sound.play('start')
      now = end + 4
      Object.assign(settings, { music: 100, effects: 100, sound: 100 })
      sound.sync()
      for (let i = 0; i < 60; i++) {
        now = end + 4 + i / 60
        sound.update('malpica', 'danger')
        if (i === 12) {
          sound.play('hit', 1.35, 'upper', 'juan', { x: 320, counter: true })
          sound.play('climax', 1, 'super', 'emilio')
          sound.play('finish')
        }
      }
      now = end + 5
      settings.mute = true
      sound.sync()
      sound.play('ok')
      sound.update()
      const data = await ctx.startRendering()
      const samples = [data.getChannelData(0), data.getChannelData(1)]
      const rms = (start, length, channel = 0) => {
        const block = samples[channel].subarray(start * rate, (start + length) * rate)
        return Math.sqrt(block.reduce((sum, n) => sum + n * n, 0) / block.length)
      }
      return {
        clips: clips.length,
        music: tracks.map((track, i) => [track, rms(i * 4 + 0.3, 1.6), rms(i * 4 + 2.3, 1.6)]),
        pause: rms(end - 3.6, 1.5),
        resumed: rms(end - 1.6, 1.5),
        quiet: [rms(end + 0.35, 0.6), rms(end + 3.1, 0.8), rms(end + 5.4, 1)],
        left: [rms(end + 1, 0.4, 0), rms(end + 1, 0.4, 1)],
        right: [rms(end + 2, 0.4, 0), rms(end + 2, 0.4, 1)],
        peak: Math.max(...samples.map((s) => s.reduce((max, v) => Math.max(max, Math.abs(v)), 0))),
      }
    })
    console.log(result)
    assert.ok(result.music.every(([, normal, danger]) => normal > 0.01 && danger > 0.01))
    assert.ok(result.quiet.every((level) => level < 0.00001))
    assert.ok(result.pause > 0 && result.pause < 0.75 * result.resumed)
    assert.ok(result.left[0] > result.left[1] * 1.5 && result.right[1] > result.right[0] * 1.5)
    assert.ok(result.peak > 0.1 && result.peak < 1)
  } finally {
    await browser.close()
  }
}
check().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
