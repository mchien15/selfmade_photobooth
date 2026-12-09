import { afterEach, describe, expect, it, vi } from 'vitest'
import { NO_BACKDROP, type BackdropDef, type ParticleSpec } from '../contracts'
import { SNOW_SPEC, createParticleField, particleSpecsFor } from './particle-field'

const snow: ParticleSpec = { ...SNOW_SPEC, count: 20 }

function run(specs: ParticleSpec[], frameMs: number, totalMs: number) {
  const field = createParticleField(specs)
  for (let i = 0; i <= Math.round(totalMs / frameMs); i++) field.step(i * frameMs)
  return field.snapshot()
}

afterEach(() => vi.unstubAllGlobals())

describe('snow falls by time not frame rate', () => {
  it.each([
    ['60 Hz vs 120 Hz', 1000 / 60, 1000 / 120],
    ['30 Hz vs 120 Hz', 1000 / 30, 1000 / 120],
  ])('%s gives the same positions', (_n, a, b) => {
    const sa = run([snow], a, 1000)
    const sb = run([snow], b, 1000)
    expect(sa).toHaveLength(20)
    sa.forEach((p, i) => {
      expect(Math.abs(p.x - sb[i].x)).toBeLessThan(0.001)
      expect(Math.abs(p.y - sb[i].y)).toBeLessThan(0.001)
    })
  })

  it('a 5 s gap moves at most 100 ms worth', () => {
    const field = createParticleField([{ ...snow, speedRange: [0.1, 0.1] }])
    field.step(0)
    const before = field.snapshot()
    field.step(5000)
    const after = field.snapshot()
    expect(before).toHaveLength(20)
    before.forEach((p, i) => {
      const moved = (after[i].y - p.y + 1.1) % 1.1
      expect(moved).toBeLessThan(0.1 * 0.1 + 1e-6)
    })
  })

  it('reduced motion keeps positions still', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const field = createParticleField([snow])
    const before = field.snapshot()
    field.step(0)
    field.step(3000)
    expect(before).toHaveLength(20)
    expect(field.snapshot()).toEqual(before)
  })

  it('snapshot is a copy', () => {
    const field = createParticleField([snow])
    field.step(0)
    const s = field.snapshot()
    const y0 = s[0].y
    field.step(500)
    expect(s[0].y).toBe(y0)
  })
})

describe('snow moves to front without segmentation', () => {
  const backdrop: BackdropDef = { id: 'b', name: 'b', paint() {}, particles: [{ ...SNOW_SPEC, kind: 'bokeh', count: 5 }] }
  it('back with segmentation, front and sparser without', () => {
    const withSeg = particleSpecsFor(backdrop, true, true)
    const without = particleSpecsFor({ ...backdrop, id: NO_BACKDROP }, true, false)
    const s1 = withSeg.find((s) => s.kind === 'snow')!
    const s2 = without.find((s) => s.kind === 'snow')!
    expect(s1.layer).toBe('back')
    expect(s2.layer).toBe('front')
    expect(s2.count).toBeLessThan(s1.count)
    expect(s2.sizeRange[1]).toBeGreaterThan(s1.sizeRange[1])
    expect(s2.opacityRange![1]).toBeLessThan(s1.opacityRange![1])
    expect(withSeg.some((s) => s.kind === 'bokeh')).toBe(true)
  })
  it('real room keeps snow in front even when a segmenter is loaded', () => {
    for (const b of [null, { ...backdrop, id: NO_BACKDROP }]) {
      expect(particleSpecsFor(b, true, true).find((s) => s.kind === 'snow')!.layer).toBe('front')
    }
  })
  it('no snow when disabled, none for null backdrop', () => {
    expect(particleSpecsFor(backdrop, false, true).some((s) => s.kind === 'snow')).toBe(false)
    expect(particleSpecsFor(null, true, false)).toHaveLength(1)
  })
})

describe('bokeh clusters at sides and top', () => {
  it('keeps bokeh off the center, in the upper part', () => {
    const s = run([{ kind: 'bokeh', count: 40, layer: 'back', colors: ['#fd9'], sizeRange: [0.2, 0.4], speedRange: [0, 0], seed: 3 }], 16, 100)
    expect(s.every((p) => p.x < 0.3 || p.x > 0.7)).toBe(true)
    expect(s.filter((p) => p.y < 0.5).length).toBeGreaterThan(s.length / 2)
  })
})
