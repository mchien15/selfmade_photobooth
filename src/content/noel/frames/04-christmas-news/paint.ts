import type { Ctx2D, FramePainter } from '../../../../contracts'
import { drawHolly } from '../../../motifs'
import { fillAll, slotMats, speckle } from '../draw'

function doubleRule(ctx: Ctx2D, y: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(100, y, 1600, 6)
  ctx.fillRect(100, y + 12, 1600, 2)
}

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    speckle(ctx, size, 4, 900, 'rgba(120,100,60,0.14)')
    doubleRule(ctx, 238, colors.ink)
    doubleRule(ctx, 362, colors.ink)
    doubleRule(ctx, 1105, colors.ink)
    slotMats(ctx, slots, colors.ink, 5)
    // fake text columns under each photo
    ctx.fillStyle = colors.gray
    for (const s of slots) for (let i = 0; i < 3; i++) ctx.fillRect(s.x, 1015 + i * 26, i === 2 ? s.width * 0.6 : s.width, 10)
    drawHolly(ctx, 190, 105, 80, colors.leaf, colors.red)
    drawHolly(ctx, 1610, 105, 80, colors.leaf, colors.red)
  },
}

export default painter
