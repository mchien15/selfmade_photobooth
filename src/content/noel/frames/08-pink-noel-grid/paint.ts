import type { FramePainter } from '../../../../contracts'
import { drawStar4, seededRandom } from '../../../motifs'
import { fillAll, slotMats } from '../draw'

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    const rnd = seededRandom(8) // fine gold glitter
    for (let i = 0; i < 70; i++) drawStar4(ctx, rnd() * size.width, rnd() * size.height, 6 + rnd() * 10, colors.gold)
    slotMats(ctx, slots, colors.cream, 16)
  },
}

export default painter
