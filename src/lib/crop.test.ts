import { describe, expect, it } from 'vitest'
import { coverCrop } from './crop'

describe('coverCrop', () => {
  it.each([
    ['16:9 to 3:2', { width: 1920, height: 1080 }, 3 / 2],
    ['16:9 to 4:3', { width: 1920, height: 1080 }, 4 / 3],
    ['16:9 to 3:4', { width: 1920, height: 1080 }, 3 / 4],
    ['9:16 to 3:2', { width: 1080, height: 1920 }, 3 / 2],
    ['same aspect', { width: 1200, height: 800 }, 3 / 2],
  ])('cover crop keeps center and target aspect: %s', (_name, src, aspect) => {
    const c = coverCrop(src, aspect)
    expect(c.width / c.height).toBeCloseTo(aspect, 3)
    expect(c.x).toBeGreaterThanOrEqual(0)
    expect(c.y).toBeGreaterThanOrEqual(0)
    expect(c.x + c.width).toBeLessThanOrEqual(src.width + 1e-6)
    expect(c.y + c.height).toBeLessThanOrEqual(src.height + 1e-6)
    expect(c.x + c.width / 2).toBeCloseTo(src.width / 2, 3)
    expect(c.y + c.height / 2).toBeCloseTo(src.height / 2, 3)
    // covers: at least one side touches the source edge
    expect(c.width === src.width || c.height === src.height).toBe(true)
  })

  it('throws on zero size', () => {
    expect(() => coverCrop({ width: 0, height: 100 }, 1.5)).toThrow()
    expect(() => coverCrop({ width: 100, height: 100 }, 0)).toThrow()
  })
})
