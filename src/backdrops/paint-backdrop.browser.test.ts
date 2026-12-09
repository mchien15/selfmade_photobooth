import { afterEach, expect, test, vi } from 'vitest'
import { NO_BACKDROP, type BackdropDef } from '../contracts'
import { clearBackdropCache, paintBackdrop } from './paint-backdrop'

const paint = vi.fn((ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, size: { width: number; height: number }) => {
  ctx.fillStyle = '#123456'
  ctx.fillRect(0, 0, size.width, size.height)
})
const def: BackdropDef = { id: 'solid', name: 'Solid', paint }
const small = { width: 40, height: 30 }
const big = { width: 80, height: 60 }

afterEach(() => {
  clearBackdropCache()
  paint.mockClear()
})

test('paints each backdrop once per size', async () => {
  const [a, b] = await Promise.all([paintBackdrop(def, small), paintBackdrop(def, small)])
  expect(a).toBe(b)
  expect(await paintBackdrop(def, small)).toBe(a)
  expect(paint).toHaveBeenCalledTimes(1)
  expect(a!.width).toBe(40)

  const other = await paintBackdrop(def, big)
  expect(other).not.toBe(a)
  expect(paint).toHaveBeenCalledTimes(2)
  const px = a!.getContext('2d')!.getImageData(1, 1, 1, 1).data
  expect([...px]).toEqual([0x12, 0x34, 0x56, 255])
})

test('returns null for no backdrop', async () => {
  expect(await paintBackdrop(null, small)).toBeNull()
  expect(await paintBackdrop({ id: NO_BACKDROP, name: 'Không đổi phông', paint }, small)).toBeNull()
  expect(paint).not.toHaveBeenCalled()
})

test('clearing the cache frees canvases', async () => {
  const a = await paintBackdrop(def, small)
  clearBackdropCache()
  expect(a!.width).toBe(0)
  const again = await paintBackdrop(def, small)
  expect(again).not.toBe(a)
  expect(paint).toHaveBeenCalledTimes(2)
})

test('a failed paint is not cached', async () => {
  paint.mockImplementationOnce(() => {
    throw new Error('boom')
  })
  await expect(paintBackdrop(def, small)).rejects.toThrow('boom')
  expect(await paintBackdrop(def, small)).not.toBeNull()
})
