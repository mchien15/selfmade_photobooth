import type { FramePainter } from '../../../../contracts'
import { drawStar5 } from '../../../motifs'
import { fillAll } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    ctx.fillStyle = colors.hole // sprocket holes on both edges
    for (let y = 24; y < size.height - 40; y += 68) {
      for (const x of [22, 548]) {
        ctx.beginPath()
        ctx.roundRect(x, y, 30, 46, 8)
        ctx.fill()
      }
    }
    for (const s of slots.slice(0, -1)) drawStar5(ctx, s.x + 24, s.y + s.height + 36, 13, colors.star)
  },
}

export default painter
