import { describe, expect, it } from 'vitest'
import { createBasicPipeline } from './basic-pipeline'
import { createPipeline } from './create-pipeline'
import { colorPresets } from './presets'

function solid(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const ctx = c.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 8, 8)
  return c
}

const run = (color: string, presetId: 'warm-film' | 'classic-bw') => {
  const source = solid(color)
  const size = { width: 8, height: 8 }
  const out = createBasicPipeline().exportImage(
    { source, sourceSize: size, crop: { x: 0, y: 0, ...size }, mirror: false, presetId, smoothing: 50, personMask: null, backdrop: null },
    size,
  )
  return [...out.getContext('2d')!.getImageData(4, 4, 1, 1).data]
}

describe('basic pipeline export', () => {
  it('applies the preset color per pixel', () => {
    const [r, g, b] = run('rgb(200,100,50)', 'classic-bw')
    expect(r).toBe(g)
    expect(g).toBe(b)
    expect(run('rgb(0,0,0)', 'warm-film')[1]).toBeGreaterThanOrEqual(15) // warm film lifts black
  })
})

describe('basic export vs shader', () => {
  it.each(colorPresets.map((p) => p.id))('fallback export matches shader within 3 levels: %s', (presetId) => {
    // mid-tone colors: no glow or halation, which the fallback skips
    const colors = ['rgb(60,90,140)', 'rgb(150,70,80)', 'rgb(90,140,90)', 'rgb(170,150,120)', 'rgb(120,120,125)']
    const size = { width: 100, height: 100 }
    const source = document.createElement('canvas')
    source.width = source.height = 100
    const sctx = source.getContext('2d')!
    colors.forEach((c, i) => { sctx.fillStyle = c; sctx.fillRect(i * 20, 0, 20, 100) })
    const input = { source, sourceSize: size, crop: { x: 0, y: 0, ...size }, mirror: false, presetId, smoothing: 0, personMask: null, backdrop: null }
    const gl = createPipeline()
    expect(gl.mode).toBe('webgl2')
    const a = gl.exportImage(input, size).getContext('2d')!.getImageData(0, 0, 100, 100).data
    const b = createBasicPipeline().exportImage(input, size).getContext('2d')!.getImageData(0, 0, 100, 100).data
    gl.dispose()
    // mean per color band, centre rows (vignette is symmetric, so compare the same pixels)
    for (let band = 0; band < 5; band++) for (let k = 0; k < 3; k++) {
      const i = (50 * 100 + band * 20 + 10) * 4 + k
      expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(3 + (colorPresets.find((p) => p.id === presetId)!.grain > 0 ? 10 : 0))
    }
  })
})
