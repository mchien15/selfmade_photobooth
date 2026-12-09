// Small drawing helpers shared by the Noel frames. Everything is in frame pixels (compose scales the ctx).
import type { Ctx2D, FrameSlot } from '../../../contracts'
import { drawStar4, seededRandom } from '../../motifs'

export interface Rect { x: number; y: number; width: number; height: number }

export function fillAll(ctx: Ctx2D, size: { width: number; height: number }, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, size.width, size.height)
}

/** Solid mat behind each photo slot (follows the oval shape), `pad` px bigger on every side. */
export function slotMats(ctx: Ctx2D, slots: FrameSlot[], color: string, pad = 12): void {
  ctx.fillStyle = color
  for (const s of slots) {
    ctx.beginPath()
    if (s.shape === 'oval') ctx.ellipse(s.x + s.width / 2, s.y + s.height / 2, s.width / 2 + pad, s.height / 2 + pad, 0, 0, Math.PI * 2)
    else ctx.roundRect(s.x - pad, s.y - pad, s.width + pad * 2, s.height + pad * 2, (s.radius ?? 0) + pad)
    ctx.fill()
  }
}

/** Seeded 4-point sparkles scattered over each slot (drawn in the overlay, so they land on the photos). */
export function sparkles(ctx: Ctx2D, slots: FrameSlot[], seed: number, perSlot: number, color: string, rMin = 14, rMax = 34): void {
  const rnd = seededRandom(seed)
  for (const s of slots) {
    for (let i = 0; i < perSlot; i++) drawStar4(ctx, s.x + rnd() * s.width, s.y + rnd() * s.height, rMin + rnd() * (rMax - rMin), color)
  }
}

/** Rectangle with a perforated stamp edge: `hole` circles are punched along the border, so pass the paper color behind it. */
export function stampEdge(ctx: Ctx2D, rect: Rect, fill: string, hole: string, r = 8, step = 22): void {
  ctx.fillStyle = fill
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
  ctx.fillStyle = hole
  const dot = (x: number, y: number) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const nx = Math.round(rect.width / step)
  const ny = Math.round(rect.height / step)
  for (let i = 0; i <= nx; i++) for (const y of [rect.y, rect.y + rect.height]) dot(rect.x + (rect.width * i) / nx, y)
  for (let j = 0; j <= ny; j++) for (const x of [rect.x, rect.x + rect.width]) dot(x, rect.y + (rect.height * j) / ny)
}

/** Fine seeded speckles for paper texture. */
export function speckle(ctx: Ctx2D, size: { width: number; height: number }, seed: number, count: number, color: string): void {
  const rnd = seededRandom(seed)
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) ctx.fillRect(rnd() * size.width, rnd() * size.height, 2 + rnd() * 3, 2 + rnd() * 3)
}
