import { expect, it } from 'vitest'
import type { CapturedShot, ImagePipeline, SessionSettings, Size } from '../contracts'
import { composeFrame } from '../frames/compose'
import { contentPacks } from './index'

const SIZE = { width: 120, height: 180 }

/** Stand-in for the WebGL pipeline: paints the source, so a placeholder shot shows up in the output. */
const pipeline: ImagePipeline = {
  canvas: document.createElement('canvas'),
  mode: 'basic',
  draw() {},
  dispose() {},
  exportImage(input, size: Size) {
    const out = document.createElement('canvas')
    out.width = size.width
    out.height = size.height
    out.getContext('2d')!.drawImage(input.source as ImageBitmap, 0, 0, size.width, size.height)
    return out
  },
}

async function placeholder() {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#c0392b'
  ctx.fillRect(0, 0, 32, 32)
  ctx.fillStyle = '#fff'
  ctx.fillRect(8, 8, 16, 16)
  return createImageBitmap(c)
}

function distinctColors(c: HTMLCanvasElement) {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
  const seen = new Set<number>()
  for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])
  return seen.size
}

it('every frame composes with every backdrop', async () => {
  const packs = contentPacks()
  const frames = packs.flatMap((p) => p.frames)
  const backdrops = packs.flatMap((p) => p.backdrops)
  expect(frames.length).toBeGreaterThanOrEqual(19)
  expect(backdrops.length).toBeGreaterThan(8)
  const image = await placeholder()
  const failures: string[] = []
  for (const frame of frames) {
    const shots: CapturedShot[] = [...new Set(frame.slots.map((s, i) => s.shotIndex ?? i))].map((shotIndex) => ({
      shotIndex, image, mirror: false, mask: null, particles: null,
    }))
    for (const backdrop of backdrops) {
      const settings: SessionSettings = {
        frameId: frame.id, colorwayId: frame.colorways[0].id, backdropId: backdrop.id, presetId: 'clear', smoothing: 0, mirror: false,
        countdownSeconds: 3, fieldValues: { name: 'Nguyễn Thị Ánh' }, snowEnabled: false, glow: false, stickers: [],
      }
      try {
        const out = await composeFrame({ frame, shots, settings, pipeline, date: new Date(2026, 11, 9), backdrop, size: SIZE })
        if (distinctColors(out) < 4) failures.push(`${frame.id} x ${backdrop.id}: blank`)
      } catch (e) {
        failures.push(`${frame.id} x ${backdrop.id}: ${e}`)
      }
    }
  }
  expect(failures).toEqual([])
}, 120_000)
