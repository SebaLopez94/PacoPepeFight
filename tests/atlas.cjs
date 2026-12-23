// Check the shipped WebPs, not just the indices in the animation tables.
const sharp = require('sharp')
const assert = require('node:assert/strict')
async function run() {
  const { assetFiles } = await import('../scripts/asset-files.mjs')
  const images = assetFiles('assets', '.webp')
  function atlas(name) {
    const file = images.get(name + '.webp')
    assert.ok(file, 'Missing atlas ' + name)
    return sharp('assets/' + file)
  }
  const { roster } = await import('../src/ui/roster.ts')
  const { tile } = await import('../src/animation/sprites.ts')
  const { arcadeCells, arcadeOffset, cel } = await import('../src/animation/arcade.ts')
  // Sample the enclosed gaps on both costumes. A recoloured patch is
  // still a defect here: the stage must be visible through these pixels.
  const gaps = {
    aj: [cel.rise, 89, 141],
    churumbel: [cel.cover, 128, 88],
    coca: [cel.ready, 148, 80],
    emilio: [cel.down, 79, 118],
    fede: [cel.cover, 131, 85],
    juan: [cel.cue, 181, 99],
    lazaro: [cel.knee, 95, 123],
    seba: [cel.release, 71, 130],
  }
  for (const { id } of roster) {
    const { data, info } = await atlas('arcade_' + id)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    for (let j = 0; j < data.length; j += 4) {
      // Allow the purple alternate costume, reject saturated chroma remnants.
      if (data[j + 3] > 80 && Math.min(data[j], data[j + 2]) - data[j + 1] > 180)
        assert.fail(id + ' has visible magenta at pixel ' + j / 4)
    }
    for (const palette of [0, arcadeCells]) {
      const sample = (frame, x, y) => {
        const index = frame + palette
        const offset = (Math.floor(index / 5) * tile + y) * info.width + (index % 5) * tile + x
        return data.subarray(offset * 4, offset * 4 + 4)
      }
      if (gaps[id]) assert.ok(sample(...gaps[id])[3] < 32, id + ' filled gap')
      if (id === 'pilar') {
        const [r, g, b, a] = sample(cel.cover, 100, 112)
        assert.ok(a > 245 && r > b && b > g + 35, 'missing pink tablet')
      }
      if (id === 'paco') {
        const [r, g, b, a] = sample(cel.throw, 88, 188)
        assert.ok(a > 245 && Math.min(r, b) - g < 55, 'magenta or transparent coat lining')
      }
    }
  }
  let checked = 0
  assert.equal(roster[0].rows, 8, 'Churumbel sheet height')
  const sheets = roster.map((f) => [f.colors, f.rows])
  for (const f of roster) sheets.push([['arcade_' + f.id], (arcadeCells / 5) * 2])
  sheets.push([['cabaret'], 2])
  sheets.push([['ajBed', 'ajBedPurple'], 4])
  for (const name of ['reactions', 'tumble', 'rise', 'brace']) sheets.push([[name], roster.length * 2])
  for (const [colors, rows] of sheets) {
    let reference
    for (const name of colors) {
      const { data, info } = await atlas(name)
        .extractChannel('alpha')
        .raw()
        .toBuffer({ resolveWithObject: true })
      const arcade = name.startsWith('arcade_')
      const columns = arcade ? 5 : name === 'brace' ? 1 : 3
      assert.equal(info.width, tile * columns, name)
      assert.equal(info.height, tile * rows, name)
      if (name === 'arcade_churumbel') {
        // The magenta key used to punch holes through the purple trousers.
        for (const index of [cel.plant, cel.retract, cel.recover, cel.cover]) {
          for (let y = 145; y <= 153; y++) {
            const start =
              (Math.floor(index / columns) * tile + y) * info.width + (index % columns) * tile
            assert.ok(
              data.subarray(start + 88, start + 130).every((a) => a >= 245),
              'tracksuit ' + index,
            )
          }
        }
      }
      if (arcade && name !== 'arcade_juan') {
        const profile = roster.find((p) => name === 'arcade_' + p.id)
        // Measure the actual shoe on the floor, excluding the lifted foot.
        const heel = (index) => {
          const x = (index % columns) * tile
          const floor = (Math.floor(index / columns) + 1) * tile
          let sum = 0,
            count = 0
          for (let y = floor - 8; y < floor; y++) {
            for (let u = 0; u < tile / 2; u++) {
              if (data[y * info.width + x + u] < 150) continue
              sum += u
              count++
            }
          }
          return ((sum / count - tile / 2) * 170) / tile + arcadeOffset({ profile }, index)
        }
        const pivot = heel(cel.lift)
        const middle = (pivot + heel(cel.return)) / 2
        assert.ok(Math.abs(heel(cel.plant) - middle) < 4, name + ' foot skips the half step')
        for (const n of [
          cel.knee,
          cel.drop,
          cel.fold,
          cel.lower,
          ...(name === 'arcade_paco' ? [] : [cel.kick]),
        ])
          assert.ok(Math.abs(heel(n) - pivot) < 4, name + ' pivot slides on ' + n)
      }
      if (rows === roster.length * 2 || arcade) {
        const half = data.length / 2
        assert.ok(
          data.subarray(0, half).equals(data.subarray(half)),
          'recovery palettes differ in shape',
        )
      }
      if (name === 'paco' || name === 'pacoPlum') {
        // The idle sleeve, chest and coat lining must survive the magenta key.
        const patches = [
          [69, 103, 84, 119],
          [90, 93, 135, 135],
          [104, 170, 116, 178],
        ]
        for (const [left, top, right, bottom] of patches) {
          for (let y = top; y <= bottom; y++) {
            for (let x = left; x <= right; x++) {
              assert.ok(data[y * info.width + x] >= 250, name + ' transparent coat at ' + x + ',' + y)
            }
          }
        }
      }
      if (reference) assert.ok(reference.equals(data), name + ' palette changed sprite silhouettes')
      reference = data
      for (let i = 0; i < rows * columns; i++) {
        let ink = 0,
          base = false
        for (let y = 0; y < tile; y++) {
          const start = (Math.floor(i / columns) * tile + y) * info.width + (i % columns) * tile
          for (let x = 0; x < tile; x++) {
            if (data[start + x] < 100) continue
            ink++
            if (y === tile - 1) base = true
            if (arcade) assert.ok(x > 0 && x < tile - 1, name + ' clipped side ' + i)
            assert.ok(y > 0, name + ' cell ' + i + ' touches upper boundary')
          }
        }
        assert.ok(ink > 1000 && base, name + ' cell ' + i + ' missing, empty or off baseline')
        checked++
      }
    }
  }
  const air = await atlas('airStrike').extractChannel('alpha').raw().toBuffer()
  assert.equal(air.length, tile * tile * 2 * roster.length)
  for (let i = 0; i < roster.length; i++) {
    let count = 0
    for (let y = 0; y < tile; y++) {
      const index = (i * tile + y) * tile * 2
      const left = air.subarray(index, index + tile)
      assert.ok(
        left.equals(air.subarray(index + tile, index + 2 * tile)),
        roster[i].name + ' airborne silhouette',
      )
      count += left.filter((x) => x > 100).length
      if (y === 0 || y === tile - 1)
        assert.ok(!left.some((x) => x > 100), roster[i].name + ' clipped airborne fist or shoe')
    }
    assert.ok(count > 1000)
    checked += 2
  }
  console.log(checked + ' cells checked across both palettes')
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
