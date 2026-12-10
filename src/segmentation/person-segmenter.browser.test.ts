import { afterEach, expect, test } from 'vitest'
import { createPersonSegmenter, type LoadedPersonSegmenter } from './person-segmenter'

let segmenter: LoadedPersonSegmenter | undefined
afterEach(() => {
  segmenter?.close()
  segmenter = undefined
})

function frame(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 360
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#4a6'
  ctx.fillRect(0, 0, 640, 360)
  ctx.fillStyle = '#dca'
  ctx.beginPath()
  ctx.ellipse(320, 160, 80, 100, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(200, 250, 240, 110)
  return c
}

const resourceUrls = () => performance.getEntriesByType('resource').map((e) => e.name)

test('loads segmenter only on demand from same origin', async () => {
  const before = resourceUrls().length
  expect(resourceUrls().filter((u) => /\/(mediapipe|models)\//.test(u))).toEqual([])
  segmenter = await createPersonSegmenter()
  const loaded = resourceUrls().slice(before)
  expect(loaded.some((u) => u.includes('/models/'))).toBe(true)
  expect(loaded.some((u) => u.includes('/mediapipe/'))).toBe(true)
  expect(loaded.filter((u) => new URL(u).origin !== location.origin)).toEqual([])
  expect(['gpu', 'cpu']).toContain(segmenter.delegate)
})

test('returns person mask for video frame', async () => {
  segmenter = await createPersonSegmenter()
  const source = frame()
  const mask = segmenter.segment(source, 1000)!
  expect(mask.data.length).toBe(mask.width * mask.height)
  expect(mask.width / mask.height).toBeCloseTo(640 / 360, 1)
  expect(mask.width).toBeLessThanOrEqual(256)
  expect(mask.data.some((v) => v > 128)).toBe(true) // the drawn person
  expect(mask.data.some((v) => v < 128)).toBe(true) // the background
  expect(mask.data).toBeInstanceOf(Uint8Array)
  const next = segmenter.segment(source, 1033)!
  expect(next.data.buffer).not.toBe(mask.data.buffer)
})

test('segments only the given region', async () => {
  segmenter = await createPersonSegmenter()
  const mask = segmenter.segment(frame(), 500, { x: 140, y: 0, width: 360, height: 360 })!
  expect(mask.width / mask.height).toBeCloseTo(1, 1)
})

test('downsizes large sources to model width', async () => {
  segmenter = await createPersonSegmenter()
  const big = document.createElement('canvas')
  big.width = 1280
  big.height = 720
  big.getContext('2d')!.drawImage(frame(), 0, 0, 1280, 720)
  const mask = segmenter.segment(big, 10)!
  expect(mask.width).toBeLessThanOrEqual(256)
  expect(mask.width / mask.height).toBeCloseTo(16 / 9, 1)
})

test('accepts equal and backward timestamps', async () => {
  segmenter = await createPersonSegmenter()
  const source = frame()
  expect(segmenter.segment(source, 5000)).not.toBeNull()
  expect(segmenter.segment(source, 5000)).not.toBeNull()
  expect(segmenter.segment(source, 100)).not.toBeNull()
})

test('shares one segmenter between concurrent creates', async () => {
  const [a, b] = await Promise.all([createPersonSegmenter(), createPersonSegmenter()])
  segmenter = a
  expect(a).toBe(b)
})

test('returns null after close', async () => {
  segmenter = await createPersonSegmenter()
  segmenter.close()
  expect(segmenter.segment(frame(), 1)).toBeNull()
})
