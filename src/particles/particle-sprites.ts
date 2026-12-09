import type { ParticleKind } from '../contracts'
import { drawSnowflake, drawStar4 } from '../content/motifs'

const SPRITE_PX = 64
const cache = new Map<string, HTMLCanvasElement | OffscreenCanvas>()

/** Soft disc (snow, bokeh), crisp 6-arm flake (crystal) or 4-point star (sparkle), drawn once per kind and color. */
export function getSprite(kind: ParticleKind, color: string): CanvasImageSource {
  const key = `${kind}|${color}`
  let c = cache.get(key)
  if (!c) {
    c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(SPRITE_PX, SPRITE_PX) : Object.assign(document.createElement('canvas'), { width: SPRITE_PX, height: SPRITE_PX })
    const ctx = c.getContext('2d') as CanvasRenderingContext2D
    const r = SPRITE_PX / 2
    if (kind === 'crystal') {
      drawSnowflake(ctx, r, r, r * 0.92, color)
    } else if (kind === 'sparkle') {
      drawStar4(ctx, r, r, r * 0.95, color)
    } else {
      const g = ctx.createRadialGradient(r, r, 0, r, r, r)
      const solid = kind === 'bokeh' ? 0.55 : 0.5
      g.addColorStop(0, color)
      g.addColorStop(solid, color)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, SPRITE_PX, SPRITE_PX)
    }
    cache.set(key, c)
  }
  return c
}
