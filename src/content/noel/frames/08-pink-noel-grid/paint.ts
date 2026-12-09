import type { FramePainter } from '../../../../contracts'
import { drawStar4, seededRandom } from '../../../motifs'
import { bowImages, drawSatinBow, fillAll, slotMats } from '../draw'

export const images = bowImages

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    const rnd = seededRandom(8) // fine gold glitter
    for (let i = 0; i < 70; i++) drawStar4(ctx, rnd() * size.width, rnd() * size.height, 6 + rnd() * 10, colors.gold)
    slotMats(ctx, slots, colors.cream, 16)
  },
  paintOverlay(ctx, { size, slots, colors, images }) {
    // in the gap between the two bottom photos, just above the date
    const bottom = slots[2].y + slots[2].height
    drawSatinBow(ctx, images?.bow, size.width / 2, bottom + 45, 80, colors.bow)
  },
}

export default painter
