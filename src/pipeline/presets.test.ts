import { describe, expect, it } from 'vitest'
import { buildToneCurve, colorPresets, smoothingStrength } from './presets'

describe('colorPresets', () => {
  it('lists four presets with warm film first', () => {
    expect(colorPresets.map((p) => [p.id, p.name, p.defaultSmoothing])).toEqual([
      ['warm-film', 'Film ấm', 10],
      ['rosy-bright', 'Trắng hồng', 45],
      ['clear', 'Trong trẻo', 20],
      ['classic-bw', 'Đen trắng cổ điển', 15],
    ])
  })

  it.each(colorPresets)('curve of $id is monotone and keeps its anchors', ({ curve }) => {
    const lut = buildToneCurve(curve)
    expect(lut).toHaveLength(256)
    for (let i = 1; i < 256; i++) expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1])
    for (const [x, y] of curve) expect(lut[x]).toBe(y)
  })

  it('rosy bright keeps black and warm film lifts it', () => {
    expect(buildToneCurve(colorPresets[1].curve)[0]).toBeLessThanOrEqual(3)
    expect(buildToneCurve(colorPresets[0].curve)[0]).toBe(18)
  })
})

describe('buildToneCurve', () => {
  it('sorts control points given out of order', () => {
    const lut = buildToneCurve([[255, 255], [0, 0], [128, 100]])
    expect(lut[128]).toBe(100)
    expect(lut[255]).toBe(255)
  })

  it('stays monotone when points dip', () => {
    const lut = buildToneCurve([[0, 0], [100, 120], [150, 90], [255, 255]])
    for (let i = 1; i < 256; i++) expect(lut[i]).toBeGreaterThanOrEqual(lut[i - 1])
  })
})

describe('smoothingStrength', () => {
  it.each([[0, 0], [100, 0.65], [50, 0.325], [-5, 0], [150, 0.65]])('maps slider %i to %f', (s, k) => {
    expect(smoothingStrength(s)).toBeCloseTo(k, 5)
  })
})
