import type { Ctx2D } from '../contracts'
import { drawAntlers, drawBell, drawBow, drawHolly, drawSantaHat, drawSnowflake, drawStar5 } from '../content/motifs'

export const MAX_STICKERS = 20

export interface StickerDef {
  id: string
  name: string
  group: string
  /** Width / height of the sticker box. The art must stay inside it (see the catalog test). */
  aspect: number
  /** Fluent emoji file under public/stickers/fluent. */
  src?: string
  /** Draws centered on (0, 0), `w` wide. */
  draw?: (ctx: Ctx2D, w: number) => void
  text?: { content: string; font: string; color: string }
}

const emoji = (file: string, name: string): StickerDef => ({ id: `fluent-${file}`, name, group: 'Emoji', aspect: 1, src: `/stickers/fluent/${file}.svg` })
const text = (id: string, content: string, font: string, color: string, aspect: number, name: string): StickerDef => ({ id, name, group: 'Chữ', aspect, text: { content, font, color } })

export const stickerCatalog: StickerDef[] = [
  { id: 'santa-hat', name: 'Mũ Noel', group: 'Đạo cụ', aspect: 1.5, draw: (ctx, w) => drawSantaHat(ctx, (-0.06 * w) / 1.2, (0.26 * w) / 1.2, w / 1.2) },
  { id: 'antlers', name: 'Sừng tuần lộc', group: 'Đạo cụ', aspect: 2, draw: (ctx, w) => drawAntlers(ctx, 0, 0.19 * (w / 0.85), w / 0.85) },
  { id: 'red-bow', name: 'Nơ đỏ', group: 'Đạo cụ', aspect: 1, draw: (ctx, w) => drawBow(ctx, 0, -0.125 * w, w, '#B3262E') },
  emoji('christmas-tree', 'Cây thông'),
  emoji('santa', 'Ông già Noel'),
  emoji('snowflake', 'Bông tuyết'),
  emoji('deer', 'Tuần lộc'),
  emoji('gift', 'Hộp quà'),
  emoji('snowman', 'Người tuyết'),
  emoji('ribbon', 'Nơ ruy băng'),
  emoji('glowing-star', 'Ngôi sao'),
  emoji('bell', 'Chuông'),
  { id: 'star-gold', name: 'Sao vàng', group: 'Hoạ tiết', aspect: 1, draw: (ctx, w) => drawStar5(ctx, 0, 0, w / 2) },
  { id: 'holly', name: 'Cành holly', group: 'Hoạ tiết', aspect: 1, draw: (ctx, w) => drawHolly(ctx, -0.27 * w, 0.05 * w, w * 0.8) },
  { id: 'snowflake-motif', name: 'Hoa tuyết', group: 'Hoạ tiết', aspect: 1, draw: (ctx, w) => drawSnowflake(ctx, 0, 0, w * 0.46, '#9FB4C7') },
  { id: 'bell-gold', name: 'Chuông vàng', group: 'Hoạ tiết', aspect: 1, draw: (ctx, w) => drawBell(ctx, 0, 0, w) },
  text('merry-wine', 'Merry Christmas', '"Great Vibes"', '#6B1A1E', 3.6, 'Merry Christmas đỏ rượu'),
  text('merry-cream', 'Merry Christmas', '"Great Vibes"', '#FFF8F0', 3.6, 'Merry Christmas kem'),
  text('date-wine', '24.12', '"Yeseva One"', '#6B1A1E', 2.8, '24.12 đỏ rượu'),
  text('date-cream', '24.12', '"Yeseva One"', '#FFF8F0', 2.8, '24.12 kem'),
]

export const findSticker = (id: string) => stickerCatalog.find((s) => s.id === id)

const images = new Map<string, Promise<HTMLImageElement>>()
function loadImage(src: string) {
  let img = images.get(src)
  if (!img) {
    const el = new Image()
    el.src = src
    img = el.decode().then(() => el)
    img.catch(() => images.delete(src)) // let a later try reload
    images.set(src, img)
  }
  return img
}

/** Paints one sticker centered on the context origin, `w` wide. Rejects when an image fails to load. */
export async function paintSticker(ctx: Ctx2D, def: StickerDef, w: number): Promise<void> {
  if (def.src) ctx.drawImage(await loadImage(def.src), -w / 2, -w / def.aspect / 2, w, w / def.aspect)
  else if (def.draw) def.draw(ctx, w)
  else if (def.text) {
    ctx.font = `${(w / def.aspect) * 0.7}px ${def.text.font}`
    ctx.fillStyle = def.text.color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(def.text.content, 0, 0, w * 0.94)
  }
}
