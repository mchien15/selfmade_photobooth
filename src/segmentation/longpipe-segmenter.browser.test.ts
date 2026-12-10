import { afterEach, expect, test } from 'vitest'
import { createPersonSegmenter, type LoadedPersonSegmenter } from './person-segmenter'

let segmenter: LoadedPersonSegmenter | undefined
afterEach(() => {
  segmenter?.close()
  segmenter = undefined
})

function frame(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#4a6'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#dca'
  ctx.beginPath()
  ctx.ellipse(width / 2, height * 0.45, width * 0.12, height * 0.28, 0, 0, Math.PI * 2)
  ctx.fill()
  return c
}

/** segment() answers with the newest finished mask: poll until one arrives. */
async function liveMask(source: HTMLCanvasElement, region?: { x: number; y: number; width: number; height: number }) {
  for (let i = 0; i < 200; i++) {
    const mask = segmenter!.segment(source, i, region)
    if (mask) return mask
    await new Promise((r) => setTimeout(r, 25))
  }
  return null
}

test('runs Longpipe from same origin', async () => {
  segmenter = await createPersonSegmenter()
  expect(segmenter.backend).toBe('longpipe')
  const urls = performance.getEntriesByType('resource').map((e) => e.name) // the worker's own requests are checked in the e2e
  expect(urls.filter((u) => new URL(u).origin !== location.origin)).toEqual([])
})

test.each([
  [1280, 720, 384, 224],
  [720, 1280, 224, 384],
])('live mask follows frame orientation %dx%d', async (w, h, mw, mh) => {
  segmenter = await createPersonSegmenter()
  const mask = (await liveMask(frame(w, h)))!
  expect(mask).not.toBeNull()
  expect([mask.width, mask.height]).toEqual([mw, mh])
  expect(mask.data.length).toBe(mask.width * mask.height)
})

test('mask follows the region, not the frame', async () => {
  segmenter = await createPersonSegmenter()
  const source = frame(1280, 720)
  const region = { x: 400, y: 0, width: 300, height: 720 } // tall slice of a landscape frame
  const mask = (await liveMask(source, region))!
  expect([mask.width, mask.height]).toEqual([224, 384])
})

test('still uses the medium model at its own size', async () => {
  segmenter = await createPersonSegmenter()
  const mask = (await segmenter.segmentStill!(frame(1920, 1080)))!
  expect([mask.width, mask.height]).toEqual([512, 320])
  const portrait = (await segmenter.segmentStill!(frame(1080, 1920)))!
  expect([portrait.width, portrait.height]).toEqual([320, 512])
})

test('mask of the other orientation is dropped, not shown', async () => {
  segmenter = await createPersonSegmenter()
  expect(await liveMask(frame(1280, 720))).not.toBeNull()
  expect(segmenter.segment(frame(720, 1280), 1)).toBeNull() // the landscape mask must not be drawn on a portrait frame
})

test('shares one segmenter between concurrent creates', async () => {
  const [a, b] = await Promise.all([createPersonSegmenter(), createPersonSegmenter()])
  segmenter = a
  expect(a).toBe(b)
})

test('returns null after close', async () => {
  segmenter = await createPersonSegmenter()
  segmenter.close()
  expect(segmenter.segment(frame(640, 360), 1)).toBeNull()
})
