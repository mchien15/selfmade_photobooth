import type { FramePainter } from '../../../../contracts'
import { fillAll, stampEdge } from '../draw'
import { drawPostmark } from '../02-santas-list/paint'

const BORDER = 50

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    // air mail border: diagonal red / cream / blue / cream stripes, clipped to the outer ring
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, size.width, size.height)
    ctx.rect(BORDER, BORDER, size.width - BORDER * 2, size.height - BORDER * 2)
    ctx.clip('evenodd')
    const stripe = 30
    ctx.lineWidth = stripe
    const cycle = [colors.red, colors.stamp, colors.blue, colors.stamp]
    for (let k = 0; k * stripe * 1.4142 < size.width + size.height; k++) {
      ctx.strokeStyle = cycle[k % 4]
      const x = k * stripe * 1.4142
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x - size.height, size.height)
      ctx.stroke()
    }
    ctx.restore()
    // photos look like stamps
    for (const s of slots) stampEdge(ctx, { x: s.x - 16, y: s.y - 16, width: s.width + 32, height: s.height + 32 }, colors.stamp, colors.paper)
    // laurel wreath around the postmark
    ctx.fillStyle = colors.green
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2
      ctx.save()
      ctx.translate(950 + Math.cos(a) * 100, 175 + Math.sin(a) * 100)
      ctx.rotate(a + Math.PI / 2 + (i % 2 ? 0.5 : -0.5))
      ctx.beginPath()
      ctx.ellipse(0, 0, 8, 17, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  },
  paintOverlay(ctx, { colors, date }) {
    drawPostmark(ctx, 950, 175, 70, 'AIR MAIL', date, colors.red)
  },
}

export default painter
