import type { FramePainter } from '../../../../contracts'
import { drawPlaid } from '../../../motifs'
import { bowImages, drawSatinBow, slotMats } from '../draw'

export const images = bowImages

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    // tartan or gingham across the whole sheet, then a cream panel that leaves a plaid frame around it
    drawPlaid(ctx, { x: 0, y: 0, width: size.width, height: size.height }, { base: colors.plaidBase, color: colors.plaidStripe, step: Number(colors.step), width: Number(colors.stripe) })
    ctx.fillStyle = colors.cream
    ctx.beginPath()
    ctx.roundRect(44, 44, size.width - 88, 1656, 20)
    ctx.fill()
    slotMats(ctx, slots, colors.accent, 6)
  },
  paintOverlay(ctx, { size, colors, images }) {
    drawSatinBow(ctx, images?.bow, size.width / 2, 1735, 110, colors.bow)
  },
}

export default painter
