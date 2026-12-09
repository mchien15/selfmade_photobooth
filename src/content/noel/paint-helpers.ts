import type { Ctx2D, Size } from '../../contracts'

/** Darken toward the corners so the middle (the person) stays calm. */
export function vignette(ctx: Ctx2D, { width, height }: Size, strength: number, color = '0,0,0'): void {
  const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, Math.hypot(width, height) / 2)
  g.addColorStop(0, `rgba(${color},0)`)
  g.addColorStop(1, `rgba(${color},${strength})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, width, height)
}

/** Fill the whole canvas with a vertical gradient: stops are [offset, color] from top to bottom. */
export function verticalGradient(ctx: Ctx2D, { width, height }: Size, stops: [number, string][]): void {
  const g = ctx.createLinearGradient(0, 0, 0, height)
  for (const [at, color] of stops) g.addColorStop(at, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, width, height)
}
