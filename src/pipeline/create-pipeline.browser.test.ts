import { afterEach, describe, expect, it } from 'vitest'
import type { ImagePipeline, PersonMask, PipelineInput } from '../contracts'
import { createPipeline } from './create-pipeline'
import { colorPresets, type ColorPreset } from './presets'

const neutral: ColorPreset = { ...colorPresets[2], curve: [[0, 0], [255, 255]], temperature: 0, tint: 0, vibrance: 0 }
const SKIN: [number, number, number] = [222, 170, 146]

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}

/** Solid color plus uniform noise of +-`noise` levels per channel. */
function noisyCanvas(w: number, h: number, color: number[], noise: number, seed = 1) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const r = rng(seed)
  for (let i = 0; i < w * h; i++) {
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = Math.round(color[k] + (r() * 2 - 1) * noise)
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** Checkerboard, a skin patch and noise: the sample photo for matching tests. */
function samplePhoto(w: number, h: number) {
  const c = noisyCanvas(w, h, [120, 130, 140], 12)
  const ctx = c.getContext('2d')!
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? 0 : 64; x < w; x += 128) { ctx.fillStyle = '#c8c8c8'; ctx.fillRect(x, y, 64, 64) }
  ctx.drawImage(noisyCanvas(w / 2, h / 2, SKIN, 8, 3), w / 4, h / 4)
  return c
}

/** Dark scene with a few bright dots, like string lights. */
function lightsPhoto(w: number, h: number) {
  const c = noisyCanvas(w, h, [40, 40, 50], 6)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  for (const [x, y] of [[0.2, 0.3], [0.5, 0.6], [0.8, 0.25]]) ctx.fillRect(x * w, y * h, w * 0.04, w * 0.04)
  return c
}

function pixels(c: HTMLCanvasElement) {
  return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
}

/** Per-channel mean and standard deviation over a rect. */
function stats(c: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number) {
  const d = c.getContext('2d')!.getImageData(x0, y0, x1 - x0, y1 - y0).data
  const n = d.length / 4
  const mean = [0, 0, 0]
  const sq = [0, 0, 0]
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mean[k] += d[i * 4 + k]; sq[k] += d[i * 4 + k] ** 2 }
  return { mean: mean.map((m) => m / n), std: sq.map((s, k) => Math.sqrt(Math.max(0, s / n - (mean[k] / n) ** 2))) }
}

function input(source: HTMLCanvasElement, extra: Partial<PipelineInput> = {}): PipelineInput {
  return {
    source, sourceSize: { width: source.width, height: source.height }, crop: { x: 0, y: 0, width: source.width, height: source.height },
    mirror: false, presetId: 'clear', smoothing: 0, personMask: null, backdrop: null, ...extra,
  }
}

function halfMask(): PersonMask {
  const data = new Uint8Array(64 * 48)
  for (let y = 0; y < 48; y++) data.fill(255, y * 64, y * 64 + 32)
  return { data, width: 64, height: 48 }
}

let pipeline: ImagePipeline
afterEach(() => pipeline?.dispose())

describe('createPipeline', () => {
  it('preview matches export at two sizes', () => {
    pipeline = createPipeline()
    expect(pipeline.mode).toBe('webgl2')
    const photo = samplePhoto(1600, 1200)
    const small = stats(pipeline.exportImage(input(photo, { presetId: 'warm-film', smoothing: 40 }), { width: 640, height: 480 }), 0, 0, 640, 480)
    const large = stats(pipeline.exportImage(input(photo, { presetId: 'warm-film', smoothing: 40 }), { width: 2048, height: 1536 }), 0, 0, 2048, 1536)
    for (let k = 0; k < 3; k++) expect(Math.abs(small.mean[k] - large.mean[k])).toBeLessThanOrEqual(2)
  })

  it('preview matches export at two sizes with glow', () => {
    pipeline = createPipeline()
    const photo = lightsPhoto(1600, 1200)
    const at = (w: number, h: number) => stats(pipeline.exportImage(input(photo, { presetId: 'warm-film', glow: true }), { width: w, height: h }), 0, 0, w, h)
    const small = at(640, 480)
    const large = at(2048, 1536)
    for (let k = 0; k < 3; k++) expect(Math.abs(small.mean[k] - large.mean[k])).toBeLessThanOrEqual(2)
  })

  it('glow brightens only around highlights', () => {
    pipeline = createPipeline([neutral])
    const [w, h] = [640, 480]
    const photo = noisyCanvas(w, h, [20, 20, 20], 0)
    const ctx = photo.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(w / 2 - 20, h / 2 - 20, 40, 40)
    const size = { width: w, height: h }
    const base = pixels(pipeline.exportImage(input(photo), size))
    const on = pixels(pipeline.exportImage(input(photo, { glow: true }), size))
    expect(pixels(pipeline.exportImage(input(photo, { glow: false }), size))).toEqual(base)
    const at = (x: number, y: number) => (y * w + x) * 4
    expect(on[at(w / 2 + 28, h / 2) + 1] - base[at(w / 2 + 28, h / 2) + 1]).toBeGreaterThan(10)
    let farWorst = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (Math.hypot(x - w / 2, y - h / 2) <= 0.1 * w) continue
      for (let k = 0; k < 3; k++) farWorst = Math.max(farWorst, Math.abs(on[at(x, y) + k] - base[at(x, y) + k]))
    }
    expect(farWorst).toBeLessThanOrEqual(1)
  })

  it('cutout edge follows the photo edge, not the mask blocks', () => {
    pipeline = createPipeline([neutral])
    const [w, h] = [640, 480]
    // Photo: dark left, bright person right, true edge at 52%. Mask: 16x12 blocks, edge at 50%.
    const photo = noisyCanvas(w, h, [0, 0, 0], 0)
    const ctx = photo.getContext('2d')!
    ctx.fillStyle = '#808080'
    ctx.fillRect(w * 0.52, 0, w, h)
    const data = new Uint8Array(16 * 12)
    for (let y = 0; y < 12; y++) data.fill(255, y * 16 + 8, y * 16 + 16)
    const backdrop = noisyCanvas(64, 48, [255, 255, 255], 0)
    const out = pixels(pipeline.exportImage(input(photo, { personMask: { data, width: 16, height: 12 }, backdrop }), { width: w, height: h }))
    const red = (x: number) => out[(240 * w + x) * 4]
    expect(red(Math.round(w * 0.51))).toBeGreaterThan(200) // dark side: plain bilinear leaves about 25 (person), the guide gives backdrop
    expect(red(Math.round(w * 0.53))).toBeLessThan(160) // bright side stays person
  })

  it('saved photo drops the room-colour halo on soft edges, live preview keeps it', () => {
    pipeline = createPipeline([neutral])
    const [w, h] = [640, 480]
    // Blue person left of 50%, white room right of it; the soft mask edge (46%-58%) lets the white show through.
    const photo = noisyCanvas(w, h, [255, 255, 255], 0)
    photo.getContext('2d')!.drawImage(noisyCanvas(w / 2, h, [30, 60, 200], 0), 0, 0)
    const data = new Uint8Array(64 * 48)
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) data[y * 64 + x] = Math.round(255 * Math.min(1, Math.max(0, (0.58 - (x + 0.5) / 64) / 0.12)))
    const backdrop = noisyCanvas(64, 48, [0, 0, 0], 0)
    const run = input(photo, { personMask: { data, width: 64, height: 48 }, backdrop })
    const red = (c: HTMLCanvasElement) => pixels(c)[(240 * w + Math.round(w * 0.52)) * 4]
    const saved = red(pipeline.exportImage(run, { width: w, height: h }))
    pipeline.draw(run, { width: w, height: h })
    const live = document.createElement('canvas')
    live.width = w
    live.height = h
    live.getContext('2d')!.drawImage(pipeline.canvas, 0, 0)
    expect(red(live)).toBeGreaterThan(70)
    expect(saved).toBeLessThan(60)
  })

  it('draw shows the same image as export', () => {
    pipeline = createPipeline()
    const photo = samplePhoto(800, 600)
    const size = { width: 400, height: 300 }
    pipeline.draw(input(photo, { presetId: 'rosy-bright', smoothing: 45 }), size)
    const drawn = document.createElement('canvas')
    drawn.width = 400
    drawn.height = 300
    drawn.getContext('2d')!.drawImage(pipeline.canvas, 0, 0)
    const exported = pipeline.exportImage(input(photo, { presetId: 'rosy-bright', smoothing: 45 }), size)
    const a = pixels(drawn)
    const b = pixels(exported)
    let worst = 0
    for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]))
    expect(worst).toBeLessThanOrEqual(1)
  })

  it('mask places person over backdrop', () => {
    pipeline = createPipeline([neutral])
    const person = noisyCanvas(256, 192, [30, 60, 200], 0)
    const backdrop = noisyCanvas(256, 192, SKIN, 20, 5)
    const size = { width: 256, height: 192 }
    const out = (smoothing: number) => pipeline.exportImage(input(person, { personMask: halfMask(), backdrop, smoothing }), size)
    const raw = out(0)
    const left = stats(raw, 16, 16, 100, 176).mean
    const rightRaw = stats(raw, 156, 16, 240, 176)
    expect(left[2]).toBeGreaterThan(190)
    expect(left[0]).toBeLessThan(40)
    expect(Math.abs(rightRaw.mean[0] - SKIN[0])).toBeLessThan(4)
    // skin-colored backdrop must stay unsmoothed
    const rightSmooth = stats(out(100), 156, 16, 240, 176)
    expect(rightSmooth.std[0]).toBeGreaterThan(rightRaw.std[0] * 0.97)
  })

  it('mask covers only its region of the frame', () => {
    pipeline = createPipeline([neutral])
    const person = noisyCanvas(256, 192, [30, 60, 200], 0)
    const backdrop = noisyCanvas(256, 192, SKIN, 0)
    // The mask was made from the left half of the frame: its person half is the left quarter of the frame.
    const maskRegion = { x: 0, y: 0, width: 128, height: 192 }
    const out = pipeline.exportImage(input(person, { personMask: halfMask(), maskRegion, backdrop }), { width: 256, height: 192 })
    expect(stats(out, 8, 16, 50, 176).mean[2]).toBeGreaterThan(190)
    expect(Math.abs(stats(out, 80, 16, 120, 176).mean[0] - SKIN[0])).toBeLessThan(6)
    expect(Math.abs(stats(out, 160, 16, 240, 176).mean[0] - SKIN[0])).toBeLessThan(6)
  })

  it('mirror flips the person side', () => {
    pipeline = createPipeline([neutral])
    const person = noisyCanvas(256, 192, [30, 60, 200], 0)
    const backdrop = noisyCanvas(256, 192, SKIN, 0)
    const out = pipeline.exportImage(input(person, { personMask: halfMask(), backdrop, mirror: true }), { width: 256, height: 192 })
    expect(stats(out, 156, 16, 240, 176).mean[2]).toBeGreaterThan(190)
    expect(stats(out, 16, 16, 100, 176).mean[2]).toBeLessThan(160)
  })

  it('smoothing keeps at least 35 percent detail', () => {
    pipeline = createPipeline([neutral])
    const skin = noisyCanvas(320, 240, SKIN, 14, 9)
    const size = { width: 320, height: 240 }
    const off = pipeline.exportImage(input(skin, { smoothing: 0 }), size)
    const a = pixels(skin)
    const b = pixels(off)
    for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(1)
    const base = stats(off, 20, 20, 300, 220).std[1]
    const full = stats(pipeline.exportImage(input(skin, { smoothing: 100 }), size), 20, 20, 300, 220).std[1]
    expect(full).toBeLessThan(base * 0.9)
    expect(full).toBeGreaterThanOrEqual(base * 0.35)
  })

  it('draws again after the context is restored', async () => {
    pipeline = createPipeline([neutral])
    const photo = noisyCanvas(64, 48, [30, 60, 200], 0)
    const size = { width: 64, height: 48 }
    const lose = pipeline.canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
    const lost = new Promise((resolve) => pipeline.canvas.addEventListener('webglcontextlost', resolve, { once: true }))
    lose.loseContext()
    await lost
    expect(() => pipeline.draw(input(photo), size)).not.toThrow()
    const restored = new Promise((resolve) => pipeline.canvas.addEventListener('webglcontextrestored', resolve, { once: true }))
    await new Promise((r) => setTimeout(r, 50)) // Chromium ignores restoreContext right after the lost event
    lose.restoreContext()
    await restored
    expect(stats(pipeline.exportImage(input(photo), size), 0, 0, 64, 48).mean[2]).toBeGreaterThan(190)
  })

  it('export rounds a fractional size', () => {
    pipeline = createPipeline([neutral])
    const out = pipeline.exportImage(input(noisyCanvas(64, 48, SKIN, 0)), { width: 268.5, height: 357.3 })
    expect([out.width, out.height]).toEqual([269, 357])
  })
})
