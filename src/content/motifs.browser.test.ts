import { describe, expect, it } from 'vitest'
import { drawAntlers, drawBell, drawBow, drawCandyCane, drawHolly, drawOrnament, drawPlaid, drawSantaHat, drawSnowflake, drawStar4, drawStar5, drawStringLights, seededRandom } from './motifs'
import type { Ctx2D } from '../contracts'

const draws: Record<string, (ctx: Ctx2D) => void> = {
  star5: (c) => drawStar5(c, 50, 50, 40),
  star4: (c) => drawStar4(c, 50, 50, 40, '#fff'),
  bow: (c) => drawBow(c, 50, 50, 80),
  holly: (c) => drawHolly(c, 50, 50, 60),
  snowflake: (c) => drawSnowflake(c, 50, 50, 40, '#fff'),
  lights: (c) => drawStringLights(c, { x: 5, y: 20 }, { x: 95, y: 20 }, 25, 6, 8),
  bell: (c) => drawBell(c, 50, 50, 70),
  candyCane: (c) => drawCandyCane(c, 50, 50, 80),
  ornament: (c) => drawOrnament(c, 50, 55, 30),
  plaid: (c) => drawPlaid(c, { x: 0, y: 0, width: 100, height: 100 }, { base: '#7a1f24', color: '#fff', step: 20, width: 6 }),
  santaHat: (c) => drawSantaHat(c, 50, 70, 80),
  antlers: (c) => drawAntlers(c, 50, 70, 90),
}

describe('motifs draw visible pixels', () => {
  it.each(Object.keys(draws))('%s paints on an empty canvas', (name) => {
    const c = document.createElement('canvas')
    c.width = c.height = 100
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    draws[name](ctx)
    const alpha = ctx.getImageData(0, 0, 100, 100).data.filter((_, i) => i % 4 === 3)
    expect(alpha.filter((a) => a > 0).length).toBeGreaterThan(80)
  })

  it('seededRandom repeats per seed', () => {
    const a = seededRandom(5)
    const b = seededRandom(5)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})
