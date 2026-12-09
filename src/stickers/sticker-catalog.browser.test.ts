import { expect, it } from 'vitest'
import { loadAppFonts } from '../content/fonts'
import { paintSticker, stickerCatalog } from './sticker-catalog'

const W = 200

it.each(stickerCatalog.map((d) => [d.id, d] as const))('%s stays inside its box', async (_id, def) => {
  await loadAppFonts()
  const [cw, ch] = [W * 3, W * 3]
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!
  ctx.translate(cw / 2, ch / 2)
  await paintSticker(ctx, def, W)
  const { data } = ctx.getImageData(0, 0, cw, ch)
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -1, -1]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 8) continue
    const x = ((i - 3) / 4) % cw
    const y = Math.floor((i - 3) / 4 / cw)
    ;[minX, minY, maxX, maxY] = [Math.min(minX, x), Math.min(minY, y), Math.max(maxX, x), Math.max(maxY, y)]
  }
  const [bw, bh] = [W, W / def.aspect]
  expect(maxX).toBeGreaterThan(minX) // drew something
  const overflow = Math.max(cw / 2 - minX - bw / 2, maxX + 1 - cw / 2 - bw / 2, ch / 2 - minY - bh / 2, maxY + 1 - ch / 2 - bh / 2)
  expect(overflow).toBeLessThanOrEqual(1) // px past the box edge, at 200 px wide
})
