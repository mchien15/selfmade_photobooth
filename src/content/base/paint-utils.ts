import type { Ctx2D, FrameSlot, Size } from '../../contracts'
import { seededRandom } from '../motifs'

/**
 * Runs `draw` on a canvas 1/4 the size, then scales it up with smoothing: 16x fewer pixels for soft washes.
 * Same input, same pixels. Draw crisp details (dots, stars) on `ctx` afterwards.
 */
export function paintSoft(ctx: Ctx2D, size: Size, draw: (low: Ctx2D, lowSize: Size) => void): void {
  const lowSize = { width: Math.max(1, Math.round(size.width / 4)), height: Math.max(1, Math.round(size.height / 4)) }
  const low = document.createElement('canvas')
  low.width = lowSize.width
  low.height = lowSize.height
  draw(low.getContext('2d', { willReadFrequently: true })!, lowSize)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(low, 0, 0, size.width, size.height)
  ctx.restore()
  low.width = 0 // frees canvas memory on iOS
}

/** Soft round blotches in random spots: cheap "noise" that is the same at every size. */
export function paintBlotches(
  ctx: Ctx2D,
  size: Size,
  { seed, count, colors, alpha, radius }: { seed: number; count: number; colors: string[]; alpha: number; radius: [number, number] },
): void {
  const rnd = seededRandom(seed)
  ctx.save()
  ctx.globalAlpha = alpha
  for (let i = 0; i < count; i++) {
    const x = rnd() * size.width
    const y = rnd() * size.height
    const r = (radius[0] + rnd() * (radius[1] - radius[0])) * size.width
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, colors[i % colors.length])
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  ctx.restore()
}

/** Fills the whole canvas with a radial gradient: `inner` at (cx, cy) as ratios, `outer` at the far corner. */
export function fillRadial(ctx: Ctx2D, size: Size, cx: number, cy: number, stops: [number, string][]): void {
  const x = cx * size.width
  const y = cy * size.height
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(size.width, size.height) * 0.6)
  for (const [at, color] of stops) g.addColorStop(at, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size.width, size.height)
}

/** Solid paper color over the whole frame. */
export function paintPaper(ctx: Ctx2D, size: Size, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, size.width, size.height)
}

/** Outline around each slot, `gap` px outside it. */
export function outlineSlots(ctx: Ctx2D, slots: FrameSlot[], color: string, lineWidth: number, gap: number): void {
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  for (const s of slots) ctx.strokeRect(s.x - gap, s.y - gap, s.width + gap * 2, s.height + gap * 2)
}
