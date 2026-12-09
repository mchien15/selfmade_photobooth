import type { FramePainter } from '../../../../contracts'
import { seededRandom } from '../../../motifs'
import { fillAll, slotMats } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    ctx.strokeStyle = colors.accent
    ctx.lineWidth = 4
    ctx.strokeRect(30, 30, size.width - 60, size.height - 60)
    slotMats(ctx, slots, colors.text, 10)
    ctx.setLineDash([16, 14]) // tear-off line
    ctx.beginPath()
    ctx.moveTo(1380, 30)
    ctx.lineTo(1380, size.height - 30)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = colors.hole // punched notches
    for (const y of [0, size.height]) {
      ctx.beginPath()
      ctx.arc(1380, y, 34, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = colors.text // barcode: seeded bars, same on every export
    const rnd = seededRandom(2412)
    for (let x = 1460; x < 1720; ) {
      const w = 3 + Math.floor(rnd() * 8)
      ctx.fillRect(x, 670, w, 120)
      x += w + 3 + Math.floor(rnd() * 6)
    }
  },
}

export default painter
