// Check the shipped WebPs, not just the indices in the animation tables.
const sharp = require('sharp')
const assert = require('node:assert/strict')
async function run() {
  const { roster } = await import('../src/roster.ts')
  const { tile } = await import('../src/sprites.ts')
  let checked = 0
  const sheets = roster.map((f) => [f.colors, f.rows])
  for (const f of roster) sheets.push([['arcade_' + f.id], 14])
  sheets.push([['cabaret'], 2])
  sheets.push([['ajBed', 'ajBedPurple'], 4])
  for (const name of ['reactions', 'tumble', 'rise', 'brace']) sheets.push([[name], roster.length * 2])
  for (const [colors, rows] of sheets) {
    let reference
    for (const name of colors) {
      const { data, info } = await sharp('assets/' + name + '.webp')
        .extractChannel('alpha')
        .raw()
        .toBuffer({ resolveWithObject: true })
      const arcade = name.startsWith('arcade_')
      const columns = arcade ? 5 : name === 'brace' ? 1 : 3
      assert.equal(info.width, tile * columns, name)
      assert.equal(info.height, tile * rows, name)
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
  const air = await sharp('assets/airStrike.webp').extractChannel('alpha').raw().toBuffer()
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
