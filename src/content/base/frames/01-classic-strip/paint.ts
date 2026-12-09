// Sample painter: copy this folder (frame.json + paint.ts) to add a frame. Draw only shapes here; text lives in frame.json.
import type { FramePainter } from '../../../../contracts'

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    ctx.fillStyle = colors.paper
    ctx.fillRect(0, 0, size.width, size.height)
  },
}

export default painter
