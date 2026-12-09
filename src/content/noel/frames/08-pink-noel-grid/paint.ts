import type { FramePainter } from '../../../../contracts'
import { drawBow, drawStar4, seededRandom } from '../../../motifs'
import { fillAll, slotMats } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    const rnd = seededRandom(8) // fine gold glitter
    for (let i = 0; i < 70; i++) drawStar4(ctx, rnd() * size.width, rnd() * size.height, 6 + rnd() * 10, colors.gold)
    slotMats(ctx, slots, colors.cream, 16)
  },
  paintOverlay(ctx, { slots, colors }) {
    const first = slots[0]
    const last = slots[3]
    for (const [x, y] of [[first.x, first.y], [last.x + last.width, first.y], [first.x, last.y + last.height], [last.x + last.width, last.y + last.height]]) {
      drawBow(ctx, x, y, 160, colors.wine)
    }
  },
}

export default painter
