import type { PlacedSticker, Size, Ctx2D } from '../contracts'
import { loadAppFonts } from '../content/fonts'
import { findSticker, paintSticker } from './sticker-catalog'

/** Draws stickers in order; the context is in sheet units, so a sticker's width is `scale * size.width`. A sticker that fails to load is skipped. */
export async function drawStickers(ctx: Ctx2D, size: Size, stickers: PlacedSticker[]): Promise<void> {
  if (!stickers.length) return
  await loadAppFonts()
  for (const s of stickers) {
    const def = findSticker(s.stickerId)
    if (!def) continue
    ctx.save()
    ctx.translate(s.x * size.width, s.y * size.height)
    ctx.rotate(s.rotation)
    try {
      await paintSticker(ctx, def, s.scale * size.width)
    } catch (e) {
      console.warn('sticker skipped', s.stickerId, e)
    }
    ctx.restore()
  }
}
