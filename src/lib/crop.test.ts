import { describe, expect, it } from 'vitest'
import { coverCrop, zoomCoverCrop, zoomLevels, zoomRegion } from './crop'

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

describe('zoom crop', () => {
  it.each([
    ['iPhone 4:3 portrait', { width: 1440, height: 1920 }, [1, 1.5, 2]],
    ['iPhone 4:3 landscape', { width: 1920, height: 1440 }, [1, 1.5, 2]],
    ['Mac 1080p', { width: 1920, height: 1080 }, [1, 1.5]],
    ['Mac 720p', { width: 1280, height: 720 }, [1]],
  ])('offers levels by resolution: %s', (_name, source, levels) => {
    expect(zoomLevels(source)).toEqual(levels)
  })

  it('zoomed cover crop is the centred 1/level of the frame at slot aspect', () => {
    const source = { width: 1920, height: 1080 }
    expect(zoomCoverCrop(source, 1.5, 1)).toEqual(coverCrop(source, 1.5))
    const c = zoomCoverCrop(source, 1.5, 2)
    expect(c.width / c.height).toBeCloseTo(1.5, 5)
    expect(c.height).toBeCloseTo(540, 5)
    expect(c.x + c.width / 2).toBeCloseTo(960, 5)
    expect(c.y + c.height / 2).toBeCloseTo(540, 5)
  })

  it('zoom region is the centred 1/level of the frame', () => {
    expect(zoomRegion({ width: 1920, height: 1080 }, 2)).toEqual({ x: 480, y: 270, width: 960, height: 540 })
  })
})
