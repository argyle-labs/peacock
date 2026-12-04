import { crc32, deflateSync, inflateSync } from 'node:zlib'

const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const channelsOf = { 2: 3, 6: 4 }

const paeth = (left, up, upLeft) => {
  const estimate = left + up - upLeft
  const toLeft = Math.abs(estimate - left)
  const toUp = Math.abs(estimate - up)
  const toUpLeft = Math.abs(estimate - upLeft)
  if (toLeft <= toUp && toLeft <= toUpLeft) return left
  return toUp <= toUpLeft ? up : upLeft
}

function unfilter(data, width, height, channels) {
  const stride = width * channels
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const type = data[y * (stride + 1)]
    const source = y * (stride + 1) + 1
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? out[y * stride + x - channels] : 0
      const up = y > 0 ? out[(y - 1) * stride + x] : 0
      const upLeft = y > 0 && x >= channels ? out[(y - 1) * stride + x - channels] : 0
      const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][type]
      if (predictor === undefined) throw new Error(`unsupported PNG filter ${type}`)
      out[y * stride + x] = (data[source + x] + predictor) & 255
    }
  }
  return out
}

export function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(signature)) throw new Error('not a PNG')
  const parts = []
  let header
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('latin1', offset + 4, offset + 8)
    const body = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') header = body
    if (type === 'IDAT') parts.push(body)
    offset += length + 12
  }
  const width = header.readUInt32BE(0)
  const height = header.readUInt32BE(4)
  const [depth, colorType, , , interlace] = header.subarray(8, 13)
  const channels = channelsOf[colorType]
  if (depth !== 8 || !channels || interlace !== 0) {
    throw new Error(
      `unsupported PNG: depth ${depth}, colour type ${colorType}, interlace ${interlace}`,
    )
  }
  const raw = unfilter(inflateSync(Buffer.concat(parts)), width, height, channels)
  if (channels === 4) return { width, height, data: raw }
  const data = Buffer.alloc(width * height * 4, 255)
  for (let i = 0; i < width * height; i++) raw.copy(data, i * 4, i * 3, i * 3 + 3)
  return { width, height, data }
}

const chunk = (type, body) => {
  const typed = Buffer.concat([Buffer.from(type, 'latin1'), body])
  const out = Buffer.alloc(typed.length + 8)
  out.writeUInt32BE(body.length, 0)
  typed.copy(out, 4)
  out.writeUInt32BE(crc32(typed), typed.length + 4)
  return out
}

export function encodePng({ width, height, data }) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  const stride = width * 4
  const filtered = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++)
    data.copy(filtered, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(filtered)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

export function resize(image, width, height) {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    const top = Math.floor((y * image.height) / height)
    const bottom = Math.max(top + 1, Math.floor(((y + 1) * image.height) / height))
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * image.width) / width)
      const right = Math.max(left + 1, Math.floor(((x + 1) * image.width) / width))
      const sum = [0, 0, 0, 0]
      for (let sy = top; sy < bottom; sy++) {
        for (let sx = left; sx < right; sx++) {
          for (let c = 0; c < 4; c++) sum[c] += image.data[(sy * image.width + sx) * 4 + c]
        }
      }
      const count = (bottom - top) * (right - left)
      for (let c = 0; c < 4; c++) data[(y * width + x) * 4 + c] = Math.round(sum[c] / count)
    }
  }
  return { width, height, data }
}
