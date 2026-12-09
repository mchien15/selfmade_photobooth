import type { FramePainter } from '../../../../contracts'
import { drawStar4, seededRandom } from '../../../motifs'
import { fillAll, slotMats } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    slotMats(ctx, slots.slice(0, 1), colors.white, 10)
    for (const [x, y, r] of [[70, 70, 30], [1130, 80, 24], [60, 1750, 22], [1140, 1760, 28]]) drawStar4(ctx, x, y, r, colors.pink)
  },
  paintOverlay(ctx, { slots, colors }) {
    const [big, ...small] = slots
    ctx.strokeStyle = colors.pink
    ctx.lineWidth = 12
    ctx.lineCap = 'square'
    for (const [x, y, dx, dy] of [
      [big.x + 24, big.y + 24, 1, 1], [big.x + big.width - 24, big.y + 24, -1, 1],
      [big.x + 24, big.y + big.height - 24, 1, -1], [big.x + big.width - 24, big.y + big.height - 24, -1, -1],
    ]) {
      ctx.beginPath() // corner bracket
      ctx.moveTo(x + dx * 90, y)
      ctx.lineTo(x, y)
      ctx.lineTo(x, y + dy * 90)
      ctx.stroke()
    }
    for (const s of small) { // the two small photos sit on the big one: give them a white edge and a pink line
      ctx.strokeStyle = colors.white
      ctx.lineWidth = 16
      ctx.strokeRect(s.x - 8, s.y - 8, s.width + 16, s.height + 16)
      ctx.strokeStyle = colors.pink
      ctx.lineWidth = 5
      ctx.strokeRect(s.x - 18, s.y - 18, s.width + 36, s.height + 36)
    }
    drawStar4(ctx, big.x + 130, big.y + 200, 40, colors.white)
    drawStar4(ctx, big.x + big.width - 180, big.y + 700, 28, colors.white)
    // barcode, top right of the big photo
    ctx.fillStyle = colors.white
    ctx.fillRect(850, 330, 230, 130)
    ctx.fillStyle = colors.ink
    const rnd = seededRandom(5)
    for (let x = 862; x < 1068; ) {
      const w = 2 + Math.floor(rnd() * 5)
      ctx.fillRect(x, 342, w, 68)
      x += w + 2 + Math.floor(rnd() * 4)
    }
  },
}

export default painter
