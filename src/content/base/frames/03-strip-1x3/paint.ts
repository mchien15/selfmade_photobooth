import type { FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { outlineSlots, paintPaper } from '../../paint-utils'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    paintPaper(ctx, size, colors.paper)
    outlineSlots(ctx, slots, colors.accent, 3, 10)
    for (const s of slots.slice(0, -1)) { // star row in the gap under each photo
      const y = s.y + s.height + (470 - 375) / 2
      for (const x of [150, 300, 450]) drawStar4(ctx, x, y, 14, colors.accent)
    }
  },
}

export default painter
