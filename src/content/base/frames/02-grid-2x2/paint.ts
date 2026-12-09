import type { FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { outlineSlots, paintPaper } from '../../paint-utils'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    paintPaper(ctx, size, colors.paper)
    outlineSlots(ctx, slots, colors.accent, 4, 12)
    for (const [x, y] of [[100, 1560], [1100, 1560], [100, 1700], [1100, 1700]]) drawStar4(ctx, x, y, 26, colors.accent)
  },
}

export default painter
