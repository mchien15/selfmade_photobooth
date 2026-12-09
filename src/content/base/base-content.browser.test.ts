import { describe, expect, it } from 'vitest'
import { contentPacks } from '../index'
import { paintVelvetStars } from './backdrops/03-velvet-stars'

const IDS = ['pink-wash', 'cream-polka', 'velvet-stars', 'spotlight', 'starry-night', 'moss', 'terracotta', 'sky-gradient']
const SIZE = { width: 1920, height: 1080 }
const [base] = contentPacks()

function paintOnce(paint: (ctx: CanvasRenderingContext2D) => void | Promise<void>) {
  const c = document.createElement('canvas')
  c.width = SIZE.width
  c.height = SIZE.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const t0 = performance.now()
  void paint(ctx)
  ctx.getImageData(0, 0, 1, 1) // canvas work is lazy: reading back makes the timing real
  const ms = performance.now() - t0
  return { ms, data: ctx.getImageData(0, 0, SIZE.width, SIZE.height).data }
}

describe('base backdrops paint the same every time', () => {
  it('has all 8 backdrops in order', () => {
    expect(base.backdrops.map((b) => b.id)).toEqual(IDS)
  })

  it.each(IDS)('%s paints the same pixels in under 50 ms', (id) => {
    const b = base.backdrops.find((x) => x.id === id)!
    const a = paintOnce((ctx) => b.paint(ctx, SIZE))
    const c = paintOnce((ctx) => b.paint(ctx, SIZE))
    const warm = paintOnce((ctx) => b.paint(ctx, SIZE)) // CI paints in software: judge the best of 3
    expect(a.data.findIndex((v, i) => v !== c.data[i])).toBe(-1)
    expect(Math.min(a.ms, c.ms, warm.ms)).toBeLessThan(50)
  })

  it('paintVelvetStars draws on any size', () => {
    const c = document.createElement('canvas')
    c.width = 200
    c.height = 300
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    paintVelvetStars(ctx, { width: 200, height: 300 })
    expect(ctx.getImageData(0, 0, 200, 300).data[3]).toBe(255)
  })
})
