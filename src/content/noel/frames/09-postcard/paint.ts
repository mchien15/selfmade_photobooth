import type { FramePainter } from '../../../../contracts'
import { drawHolly, drawStar5 } from '../../../motifs'
import { drawPostmark } from '../02-santas-list/paint'
import { fillAll, stampEdge } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    for (const s of slots) stampEdge(ctx, { x: s.x - 22, y: s.y - 22, width: s.width + 44, height: s.height + 44 }, colors.stamp, colors.paper)
    ctx.fillStyle = colors.line
    ctx.fillRect(1108, 330, 3, 790)
    for (const y of [640, 720, 800]) ctx.fillRect(1160, y, 550, 3) // address lines
    drawHolly(ctx, 920, 1010, 120)
  },
  paintOverlay(ctx, { colors, date }) {
    stampEdge(ctx, { x: 1520, y: 60, width: 170, height: 210 }, colors.stamp, colors.paper, 7, 20)
    ctx.strokeStyle = colors.accent
    ctx.lineWidth = 3
    ctx.strokeRect(1540, 80, 130, 170)
    drawStar5(ctx, 1605, 165, 42, colors.star)
    drawPostmark(ctx, 1480, 200, 85, 'NORTH POLE', date, colors.mark)
  },
}

export default painter
