import { describe, expect, it } from 'vitest'
import type { BackdropDef, PresetId } from '../../contracts'

const modules = import.meta.glob<{ default: BackdropDef }>(['./backdrops/*.ts', '!./backdrops/*.test.ts'], { eager: true })
const backdrops = Object.values(modules).map((m) => m.default)

const EXPECTED: Record<string, PresetId> = {
  'tartan-burgundy': 'warm-film',
  'tree-lights-bokeh': 'warm-film',
  'velvet-snow': 'warm-film',
  'moss-string-lights': 'warm-film',
  'pink-burgundy-bows': 'rosy-bright',
  'pink-gingham': 'rosy-bright',
  'ice-blue-sparkle': 'clear',
  'cream-curtain-bows': 'warm-film',
  'gift-wrap-cream': 'warm-film',
}

const W = 1920
const H = 1080

async function paintPixels(b: BackdropDef): Promise<{ data: Uint8ClampedArray; ms: number }> {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const t0 = performance.now()
  await b.paint(ctx, { width: W, height: H })
  const ms = performance.now() - t0
  return { data: ctx.getImageData(0, 0, W, H).data, ms }
}

describe('noel backdrops paint the same every time', () => {
  it('has every expected backdrop with its preset', () => {
    expect(Object.fromEntries(backdrops.map((b) => [b.id, b.suggestedPresetId]))).toMatchObject(EXPECTED)
  })

  it.each(Object.keys(EXPECTED))('%s: same pixels twice, under 50 ms', async (id) => {
    const b = backdrops.find((x) => x.id === id)!
    await paintPixels(b) // warm up
    const first = await paintPixels(b)
    const second = await paintPixels(b)
    const third = await paintPixels(b) // CI paints in software: judge the best of 3
    expect(first.data.some((v, i) => i % 4 === 3 && v !== 255)).toBe(false) // fully opaque
    expect(first.data.findIndex((v, i) => v !== second.data[i])).toBe(-1)
    console.log(`timing ${id}: ${first.ms.toFixed(1)} ms`)
    expect(Math.min(first.ms, second.ms, third.ms)).toBeLessThan(50)
  })

  it('particles are behind the person and bokeh holds still', () => {
    for (const b of backdrops) {
      for (const p of b.particles ?? []) {
        expect(p.layer).toBe('back')
        expect(p.count).toBeGreaterThan(0)
        if (p.kind === 'bokeh') expect(p.speedRange).toEqual([0, 0])
      }
    }
    expect(backdrops.find((b) => b.id === 'tree-lights-bokeh')!.particles!.some((p) => p.kind === 'bokeh')).toBe(true)
  })
})

describe('gift-wrap layout', () => {
  it('is the same fractions at any size and keeps motifs apart', async () => {
    const { giftWrapLayout } = await import('./backdrops/09-gift-wrap-cream')
    const a = giftWrapLayout()
    expect(a).toEqual(giftWrapLayout())
    expect(a.length).toBeGreaterThan(8)
    for (const p of a) expect(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1).toBe(true)
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) expect(Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y)).toBeGreaterThanOrEqual(0.2)
  })
})
