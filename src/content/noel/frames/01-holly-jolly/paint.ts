import type { FramePainter } from '../../../../contracts'
import { fillAll } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    fillAll(ctx, size, colors.paper)
    ctx.strokeStyle = colors.gold
    for (const [inset, width] of [[30, 1.5], [44, 0.75]]) { // double hairline, the only ornament
      ctx.lineWidth = width
      ctx.strokeRect(inset, inset, size.width - inset * 2, size.height - inset * 2)
    }
  },
}

export default painter
