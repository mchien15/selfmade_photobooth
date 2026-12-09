import { expect, it } from 'vitest'
import { drawStickers } from './draw-stickers'

const SHEET = { width: 600, height: 900 }

async function paintAt(width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = (width * SHEET.height) / SHEET.width
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.scale(width / SHEET.width, width / SHEET.width)
  await drawStickers(ctx, SHEET, [{ id: 'a', stickerId: 'star-gold', x: 0.3, y: 0.4, scale: 0.2, rotation: Math.PI / 6 }])
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -1, -1]
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 2] > 240) continue // white background
    const x = (i / 4) % canvas.width
    const y = Math.floor(i / 4 / canvas.width)
    ;[minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)]
  }
  return { minX, minY, maxX, maxY }
}

it('sticker position survives export at any size', async () => {
  const small = await paintAt(600)
  const big = await paintAt(1200)
  expect(small.maxX).toBeGreaterThan(small.minX)
  expect((small.minX + small.maxX) / 2).toBeCloseTo(0.3 * 600, -1) // centered on x = 30%
  for (const k of ['minX', 'minY', 'maxX', 'maxY'] as const) expect(Math.abs(big[k] / 2 - small[k])).toBeLessThanOrEqual(1)
})
