// Test-only painter: white paper, red dot straddling the edge of slot 0, so tests can check layer order.
import type { FramePainter } from '../../../contracts'

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    ctx.fillStyle = colors.paper
    ctx.fillRect(0, 0, size.width, size.height)
  },
  paintOverlay(ctx, { slots, colors }) {
    ctx.fillStyle = colors.dot
    ctx.fillRect(slots[0].x - 10, slots[0].y + 20, 20, 20)
  },
}

export default painter
