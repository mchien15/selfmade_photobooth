// Template: paper color + decoration shapes in paintBackground; text lives in frame.json.
import type { FramePainter } from '../../../../contracts'
import { paintPaper } from '../../paint-utils'

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    paintPaper(ctx, size, colors.paper)
    ctx.fillStyle = colors.dot // film-style dots along both edges
    for (const x of [25, size.width - 25]) {
      for (let y = 30; y < size.height; y += 60) {
        ctx.beginPath()
        ctx.arc(x, y, 8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  },
}

export default painter
