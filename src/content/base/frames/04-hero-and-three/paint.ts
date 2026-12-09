import type { FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { outlineSlots, paintPaper } from '../../paint-utils'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    paintPaper(ctx, size, colors.paper)
    outlineSlots(ctx, slots, colors.accent, 4, 12)
    ctx.strokeStyle = colors.accent // quote box
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(60, 1390, 1080, 350, 28)
    ctx.stroke()
    drawStar4(ctx, 600, 1405, 22, colors.accent)
  },
}

export default painter
