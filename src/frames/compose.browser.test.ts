import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BackdropDef, CapturedShot, Ctx2D, FrameDef, FrameSlot, ImagePipeline, ParticleSnapshot, PipelineInput, SessionSettings, Size } from '../contracts'
import { composeFrame, resolveText, resolveValues } from './compose'
import { loadFrame } from './frames'
import frameJson from './test-frames/test-strip/frame.json'
import painter from './test-frames/test-strip/paint'

// Phase 10 owns the real particle drawing; this stand-in draws a square per particle.
vi.mock('../particles/particle-field', () => ({
  drawParticleSnapshot(ctx: CanvasRenderingContext2D, size: Size, snapshot: ParticleSnapshot, layer: string) {
    for (const p of snapshot) {
      if (p.layer !== layer) continue
      const r = p.size * size.width
      ctx.fillStyle = p.color
      ctx.fillRect(p.x * size.width - r, p.y * size.height - r, r * 2, r * 2)
    }
  },
}))

// Like Phase 04's cache: one canvas per size, returned to every caller.
const cache = vi.hoisted(() => new Map<string, HTMLCanvasElement>())
vi.mock('../backdrops/paint-backdrop', () => ({
  async paintBackdrop(_b: unknown, size: Size) {
    const key = `${size.width}x${size.height}`
    if (!cache.has(key)) {
      const c = document.createElement('canvas')
      c.width = size.width
      c.height = size.height
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#ffff00'
      ctx.fillRect(0, 0, size.width, size.height)
      cache.set(key, c)
    }
    return cache.get(key)!
  },
}))

const frame = loadFrame({ json: frameJson as FrameDef, painter })!
const GREEN = '#00ff00'
const BLUE = '#0000ff'

const solid = (color: string) => {
  const c = document.createElement('canvas')
  c.width = c.height = 40
  const ctx = c.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 40, 40)
  return createImageBitmap(c)
}

const mask = (): CapturedShot['mask'] => {
  const data = new Uint8Array(40 * 40)
  for (let y = 0; y < 40; y++) data.fill(255, y * 40, y * 40 + 20) // left half is the person
  return { data, width: 40, height: 40 }
}

// Stand-in for the real pipeline: backdrop where the mask is 0, source where it is 255.
const pipeline: ImagePipeline = {
  canvas: document.createElement('canvas'),
  mode: 'basic',
  draw() {},
  dispose() {},
  exportImage(input: PipelineInput, size: Size) {
    const out = document.createElement('canvas')
    out.width = size.width
    out.height = size.height
    const ctx = out.getContext('2d')!
    if (input.backdrop) ctx.drawImage(input.backdrop, 0, 0, size.width, size.height)
    ctx.save()
    if (input.personMask) {
      ctx.beginPath()
      ctx.rect(0, 0, size.width / 2, size.height)
      ctx.clip()
    }
    ctx.drawImage(input.source as ImageBitmap, 0, 0, size.width, size.height)
    ctx.restore()
    return out
  },
}

const backdrop: BackdropDef = { id: 'yellow', name: 'Yellow', paint: (ctx, s) => { ctx.fillStyle = '#ffff00'; ctx.fillRect(0, 0, s.width, s.height) } }

const settings: SessionSettings = {
  frameId: frame.id, colorwayId: 'plain', backdropId: 'yellow', presetId: 'clear', smoothing: 0, mirror: false,
  countdownSeconds: 3, fieldValues: { name: 'Nguyễn Văn An Khang Nhi' }, snowEnabled: false, glow: false, stickers: [],
}

const shot = (shotIndex: number, image: ImageBitmap, extra: Partial<CapturedShot> = {}): CapturedShot =>
  ({ shotIndex, image, mirror: false, mask: null, particles: null, ...extra })

const px = (c: HTMLCanvasElement, x: number, y: number, k = 1) =>
  Array.from(c.getContext('2d')!.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data).slice(0, 3)
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))

describe('composeFrame', () => {
  afterEach(() => vi.restoreAllMocks())

  it('still composes when a font fails to load', async () => {
    vi.spyOn(document.fonts, 'load').mockRejectedValue(new Error('NetworkError'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const canvas = await composeFrame({ frame, shots: [shot(0, await solid(GREEN))], settings, pipeline, date: new Date(2026, 11, 9), backdrop: null })
    expect(px(canvas, 200, 150)).toEqual(hex(GREEN))
  })

  it('composes shots into slots in render order', async () => {
    const shots = [shot(0, await solid(GREEN)), shot(1, await solid(BLUE))]
    const input = { frame, shots, settings, pipeline, date: new Date(2026, 11, 9), backdrop: null as null }
    for (const k of [1, 0.5]) {
      const canvas = await composeFrame({ ...input, size: { width: 400 * k, height: 700 * k } })
      expect([canvas.width, canvas.height]).toEqual([400 * k, 700 * k])
      expect(px(canvas, 200, 150, k)).toEqual(hex(GREEN))
      expect(px(canvas, 200, 400, k)).toEqual(hex(BLUE))
      expect(px(canvas, 120, 570, k)).toEqual(hex(GREEN)) // repeated slot reuses shot 0
      expect(px(canvas, 55, 305, k)).toEqual([255, 255, 255]) // oval corner is paper
      expect(px(canvas, 20, 20, k)).toEqual([255, 255, 255])
      expect(px(canvas, 55, 80, k)).toEqual([255, 0, 0]) // overlay above the photo
      const ctx = canvas.getContext('2d')!
      const text = ctx.getImageData(100 * k, 640 * k, 200 * k, 40 * k).data
      expect(Array.from({ length: text.length / 4 }, (_, i) => text[i * 4]).some((r) => r < 100)).toBe(true) // text drawn
    }
  })

  it('places particle snapshot behind and in front', async () => {
    const particles: ParticleSnapshot = [
      { kind: 'sparkle', layer: 'back', x: 0.25, y: 0.5, size: 0.05, opacity: 1, color: '#ff00ff', rotation: 0 }, // behind the person
      { kind: 'sparkle', layer: 'back', x: 0.75, y: 0.5, size: 0.05, opacity: 1, color: '#ff00ff', rotation: 0 }, // in the open backdrop
      { kind: 'sparkle', layer: 'front', x: 0.25, y: 0.25, size: 0.05, opacity: 1, color: '#00ffff', rotation: 0 },
    ]
    const shots = [shot(0, await solid(GREEN), { mask: mask(), particles }), shot(1, await solid(BLUE))]
    for (const k of [1, 0.5]) {
      const canvas = await composeFrame({
        frame, shots, settings, pipeline, date: new Date(), backdrop, size: { width: 400 * k, height: 700 * k },
      })
      expect(px(canvas, 275, 150, k)).toEqual(hex('#ff00ff'))
      expect(px(canvas, 125, 150, k)).toEqual(hex(GREEN))
      expect(px(canvas, 125, 100, k)).toEqual(hex('#00ffff'))
    }
  })
})

it('leaves the cached backdrop untouched across same-size slots', async () => {
  const two = loadFrame({
    json: { ...(frameJson as FrameDef), slots: [{ x: 50, y: 50, width: 300, height: 200 }, { x: 50, y: 300, width: 300, height: 200 }], texts: [] },
    painter,
  })!
  const particles: ParticleSnapshot = [{ kind: 'sparkle', layer: 'back', x: 0.75, y: 0.5, size: 0.05, opacity: 1, color: '#ff00ff', rotation: 0 }]
  const shots = [shot(0, await solid(GREEN), { mask: mask(), particles }), shot(1, await solid(BLUE), { mask: mask() })]
  const canvas = await composeFrame({ frame: two, shots, settings, pipeline, date: new Date(), backdrop })
  expect(px(canvas, 275, 400)).toEqual(hex('#ffff00')) // slot 2 shows the backdrop, without shot 1's particle
  const cached = cache.get('300x200')!
  expect(cached.width).toBe(300)
  expect(Array.from(cached.getContext('2d')!.getImageData(225, 100, 1, 1).data).slice(0, 3)).toEqual(hex('#ffff00'))
})

it('draws emptySlot inside slots without a shot, clipped to the slot', async () => {
  const emptySlot = (ctx: Ctx2D, slot: FrameSlot) => {
    ctx.fillStyle = '#ff00ff'
    ctx.fillRect(slot.x - 50, slot.y - 50, slot.width + 100, slot.height + 100)
  }
  const canvas = await composeFrame({ frame, shots: [shot(0, await solid(GREEN))], settings, pipeline, date: new Date(), backdrop: null, emptySlot })
  expect(px(canvas, 200, 150)).toEqual(hex(GREEN)) // slot with a shot is untouched
  expect(px(canvas, 200, 400)).toEqual(hex('#ff00ff')) // empty slot
  expect(px(canvas, 20, 400)).toEqual([255, 255, 255]) // clipped: paper outside the slot
  const blank = await composeFrame({ frame, shots: [], settings, date: new Date(), backdrop: null, emptySlot }) // thumbnails need no pipeline
  expect(px(blank, 200, 150)).toEqual(hex('#ff00ff'))
})

describe('text', () => {
  it('fills fields and date after fonts load', async () => {
    expect(resolveValues(frame, { name: 'Nguyễn Văn An Khang Nhi'.normalize('NFD') })).toEqual({ name: 'Nguyễn Văn' })
    expect(resolveValues(frame, { name: '  ' })).toEqual({ name: 'Bạn' })
    expect(resolveText('{field:name} {date}', { name: 'An' }, new Date(2026, 0, 5))).toBe('An 05.01.2026')
    await composeFrame({ frame, shots: [shot(0, await solid(GREEN)), shot(1, await solid(BLUE))], settings, pipeline, date: new Date(), backdrop: null })
    expect(document.fonts.check('40px "Be Vietnam Pro"', 'Việt')).toBe(true)
  })
})

describe('painter images', () => {
  const redPng = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 4
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 4, 4)
    return c.toDataURL('image/png')
  }
  const withImages = (images: Record<string, string>) =>
    loadFrame({
      json: frameJson as FrameDef,
      images,
      painter: { paintOverlay: (ctx, info) => { const img = info.images?.dot; if (img) ctx.drawImage(img, 0, 0, 100, 100) } },
    })!

  it('passes decoded images to the painter', async () => {
    const canvas = await composeFrame({ frame: withImages({ dot: redPng() }), shots: [], settings, date: new Date(), backdrop: null })
    expect(px(canvas, 50, 50)).toEqual(hex('#ff0000'))
  })

  it('draws nothing when an image fails to load', async () => {
    const canvas = await composeFrame({ frame: withImages({ dot: 'data:image/png;base64,AAAA' }), shots: [], settings, date: new Date(), backdrop: null })
    expect(px(canvas, 50, 50)).not.toEqual(hex('#ff0000'))
  })
})
