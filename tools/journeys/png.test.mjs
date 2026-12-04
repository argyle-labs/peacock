import { strict as assert } from 'node:assert'
import { it } from 'node:test'
import { decodePng, encodePng, resize } from './png.mjs'

const gradient = (width, height) => {
  const data = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++)
    data.set([i % 256, (i * 3) % 256, (i * 7) % 256, 255], i * 4)
  return { width, height, data }
}

it('decodes what it encodes', () => {
  const image = gradient(13, 9)
  const decoded = decodePng(encodePng(image))
  assert.equal(decoded.width, 13)
  assert.equal(decoded.height, 9)
  assert.ok(decoded.data.equals(image.data))
})

it('rejects data that is not a PNG', () => {
  assert.throws(() => decodePng(Buffer.from('not a png at all')), /not a PNG/)
})

it('averages pixels when scaling down', () => {
  const image = { width: 2, height: 1, data: Buffer.from([0, 0, 0, 255, 100, 200, 50, 255]) }
  assert.deepEqual([...resize(image, 1, 1).data], [50, 100, 25, 255])
})
