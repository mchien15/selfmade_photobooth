import type { Ctx2D, FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { sparkles } from '../draw'

function pinstripes(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string) {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = 'rgba(255,255,255,0.13)'
  for (let i = 8; i < w; i += 16) ctx.fillRect(x + i, y, 2, h)
}

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    pinstripes(ctx, 0, 0, size.width, size.height, colors.paper)
    pinstripes(ctx, 650, 650, 500, 500, colors.center)
    ctx.strokeStyle = colors.sparkle
    ctx.lineWidth = 4
    for (const s of [...slots, { x: 650, y: 650, width: 500, height: 500 }]) ctx.strokeRect(s.x - 8, s.y - 8, s.width + 16, s.height + 16)
  },
  paintOverlay(ctx, { slots, colors }) {
    sparkles(ctx, slots, 7, 3, colors.sparkle, 16, 40)
    for (const [x, y, r] of [[715, 715, 32], [1085, 715, 22], [715, 1085, 22], [1085, 1085, 32], [900, 700, 20], [900, 1100, 20]]) drawStar4(ctx, x, y, r, colors.sparkle)
  },
}

export default painter
