import { expect, test, vi } from 'vitest'
import type { PersonMask, PersonSegmenter } from '../contracts'
import { stillMask } from './still-mask'

const mask = (width: number, height: number): PersonMask => ({ data: new Uint8Array(width * height).fill(255), width, height })
const image = { width: 1920, height: 1080 } as ImageBitmap
const never = new Promise<null>(() => undefined)

/** A segmenter whose medium model never answers; the small one (fast) does. */
const segmenter = (overrides: Partial<PersonSegmenter> = {}): PersonSegmenter => ({
  segment: () => null,
  segmentStill: (_s, _r, options) => (options?.fast ? Promise.resolve(mask(384, 224)) : never),
  close: () => undefined,
  ...overrides,
})

test('falls back to the small model when the medium one is late', async () => {
  vi.useFakeTimers()
  const result = stillMask(segmenter(), image, { budgetMs: 12_000, preview: null })
  await vi.advanceTimersByTimeAsync(12_000)
  expect(await result).toMatchObject({ width: 384, height: 224 })
  vi.useRealTimers()
})

test('uses the preview mask when the small model fails too', async () => {
  vi.useFakeTimers()
  const preview = mask(512, 320)
  const result = stillMask(segmenter({ segmentStill: () => never }), image, { budgetMs: 100, preview })
  await vi.advanceTimersByTimeAsync(5_000)
  expect(await result).toBe(preview)
  vi.useRealTimers()
})

test('gives no mask when nothing answered and the preview has the wrong orientation', async () => {
  vi.useFakeTimers()
  const result = stillMask(segmenter({ segmentStill: () => never }), image, { budgetMs: 100, preview: mask(320, 512) })
  await vi.advanceTimersByTimeAsync(5_000)
  expect(await result).toBeNull()
  vi.useRealTimers()
})
