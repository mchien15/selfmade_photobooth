// Template for oval cards: card border in the background, lace ring over the photo edge.
import type { FramePainter } from '../../../../contracts'
import { paintPaper } from '../../paint-utils'

const SCALLOPS = 72

const painter: FramePainter = {
  paintBackground(ctx, { size, colors }) {
    paintPaper(ctx, size, colors.paper)
    ctx.strokeStyle = colors.accent
    ctx.lineWidth = 5
    ctx.strokeRect(40, 40, size.width - 80, size.height - 80)
    ctx.lineWidth = 2
    ctx.strokeRect(58, 58, size.width - 116, size.height - 116)
  },
  paintOverlay(ctx, { slots, colors }) {
    const s = slots[0]
    const cx = s.x + s.width / 2
    const cy = s.y + s.height / 2
    ctx.strokeStyle = colors.accent
    ctx.fillStyle = colors.paper
    ctx.lineWidth = 4
    for (let i = 0; i < SCALLOPS; i++) { // ring of lace scallops, each a small circle on the oval edge
      const a = (i / SCALLOPS) * Math.PI * 2
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * s.width / 2, cy + Math.sin(a) * s.height / 2, 17, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    for (const grow of [20, 38]) {
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(cx, cy, s.width / 2 + grow, s.height / 2 + grow, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  },
}

export default painter
