'use strict'

const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const source = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'library.js'), 'utf8')
const context = { console }
vm.runInNewContext(source, context)

function makeLibrary (width, height, data) {
  const image = { data: new Uint8ClampedArray(data) }
  const client = {
    surface: {
      context: {
        getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(image.data), width: w, height: h }),
        putImageData: (img) => { image.data.set(img.data) }
      }
    }
  }
  const library = new context.Library(client)
  library.image = image
  return library
}

function pixelAt (data, width, x, y) {
  const i = (y * width + x) * 4
  return Array.from(data.slice(i, i + 4))
}

const width = 5
const height = 5
const rect = { x: 0, y: 0, w: width, h: height }
const sharpen = [[0, -1, 0], [-1, 5, -1], [0, -1, 0]]

// Uniform gray image: the old code skipped out-of-bounds taps and amplified
// border pixels to white. Border pixels must now be copied unchanged.
const fill = []
for (let i = 0; i < width * height; i++) fill.push(100, 100, 100, 255)
const library = makeLibrary(width, height, fill)
library.convolve(sharpen, rect)
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    assert.deepStrictEqual(pixelAt(library.image.data, width, x, y), [100, 100, 100, 255], `pixel ${x},${y}`)
  }
}

// Non-uniform image: the interior center is still sharpened (5 * 110 - 4 * 100 = 150),
// while border pixels remain untouched.
const data = []
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const v = (x === 2 && y === 2) ? 110 : 100
    data.push(v, v, v, 255)
  }
}
const library2 = makeLibrary(width, height, data)
library2.convolve(sharpen, rect)
assert.deepStrictEqual(pixelAt(library2.image.data, width, 2, 2), [150, 150, 150, 255], 'interior should still be sharpened')
assert.deepStrictEqual(pixelAt(library2.image.data, width, 0, 0), [100, 100, 100, 255], 'corner should be untouched')
assert.deepStrictEqual(pixelAt(library2.image.data, width, 2, 0), [100, 100, 100, 255], 'border should be untouched')

console.log('convolve tests passed')
