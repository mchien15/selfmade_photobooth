import type { FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { outlineSlots, paintPaper } from '../../paint-utils'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    paintPaper(ctx, size, colors.paper)
    ctx.fillStyle = colors.accent // the text cell in the middle
    ctx.globalAlpha = 0.28
    ctx.fillRect(630, 630, 540, 540)
    ctx.globalAlpha = 1
    outlineSlots(ctx, slots, colors.accent, 4, 8)
    drawStar4(ctx, 900, 700, 30, colors.accent)
  },
}

export default painter
