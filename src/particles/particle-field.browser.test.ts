import { describe, expect, it } from 'vitest'
import { SNOW_SPEC, createParticleField, drawParticleSnapshot } from './particle-field'
import type { ParticleSpec, Size } from '../contracts'

const BOKEH: ParticleSpec = { kind: 'bokeh', count: 40, layer: 'back', colors: ['#FFD9A0', '#F6C27A'], sizeRange: [0.1, 0.3], speedRange: [0, 0], opacityRange: [0.25, 0.6], seed: 7 }
const SPARKLE: ParticleSpec = { kind: 'sparkle', count: 10, layer: 'front', colors: ['#FFF8F0'], sizeRange: [0.02, 0.04], speedRange: [0, 0], seed: 9 }

function canvas(size: Size) {
  const c = document.createElement('canvas')
  c.width = size.width
  c.height = size.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#201010'
  ctx.fillRect(0, 0, size.width, size.height)
  return { c, ctx }
}

const pixels = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data

function advancedField() {
  const field = createParticleField([SNOW_SPEC, BOKEH, SPARKLE])
  for (let t = 0; t <= 2000; t += 16) field.step(t)
  return field
}

describe('snapshot redraws identical particles', () => {
  it('same pixels as drawing the field directly', () => {
    const size = { width: 640, height: 360 }
    const field = advancedField()
    const a = canvas(size)
    const b = canvas(size)
    for (const layer of ['back', 'front'] as const) {
      field.draw(a.ctx, size, layer)
      drawParticleSnapshot(b.ctx, size, field.snapshot(), layer)
    }
    expect(pixels(a.c)).toEqual(pixels(b.c))
    expect(pixels(a.c).some((v, i) => i % 4 === 0 && v > 100)).toBe(true) // something was drawn
  })

  it('640 px and 2048 px put particles at the same relative spots', () => {
    const small = { width: 640, height: 360 }
    const big = { width: 2048, height: 1152 }
    const field = advancedField()
    const snap = field.snapshot()
    const a = canvas(small)
    const b = canvas(big)
    for (const layer of ['back', 'front'] as const) {
      drawParticleSnapshot(a.ctx, small, snap, layer)
      drawParticleSnapshot(b.ctx, big, snap, layer)
    }
    const down = canvas(small)
    down.ctx.drawImage(b.c, 0, 0, small.width, small.height)
    const pa = pixels(a.c)
    const pb = pixels(down.c)
    let diff = 0
    for (let i = 0; i < pa.length; i++) diff += Math.abs(pa[i] - pb[i])
    expect(diff / pa.length).toBeLessThan(3)
  })
})

describe('particle field fits frame budget', () => {
  it('120 snow + 40 bokeh draw under 4 ms per frame at 1280x720', () => {
    const size = { width: 1280, height: 720 }
    const field = createParticleField([SNOW_SPEC, BOKEH])
    const { ctx } = canvas(size)
    const frames = 120
    const start = performance.now()
    for (let i = 0; i < frames; i++) {
      field.step(i * 16)
      ctx.clearRect(0, 0, size.width, size.height)
      field.draw(ctx, size, 'back')
    }
    expect((performance.now() - start) / frames).toBeLessThan(4)
  })
})
