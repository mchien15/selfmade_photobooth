import type { Ctx2D, FramePainter } from '../../../../contracts'
import { drawStar4 } from '../../../motifs'
import { bowImages, drawSatinBow, fillAll } from '../draw'

export const images = bowImages

/** Circles of radius `r` centered on an ellipse. */
function ringOfDots(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, n: number, r: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    const o = slots[0]
    const cx = o.x + o.width / 2
    const cy = o.y + o.height / 2
    const rx = o.width / 2 + 80
    const ry = o.height / 2 + 80
    ctx.fillStyle = colors.lace
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ringOfDots(ctx, cx, cy, rx, ry, 64, 26) // scalloped edge
    ctx.fillStyle = colors.paper
    ringOfDots(ctx, cx, cy, rx - 36, ry - 36, 64, 7) // eyelets
    ringOfDots(ctx, cx, cy, rx - 62, ry - 62, 96, 3.5)
    ctx.strokeStyle = colors.paper
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx - 18, ry - 18, 0, 0, Math.PI * 2)
    ctx.stroke()
  },
  paintOverlay(ctx, { size, slots, colors, images }) {
    // tails end on the lace band, 8px inside the photo at most
    const w = 240
    drawSatinBow(ctx, images?.bow, size.width / 2, slots[0].y + 8 - (w * 539) / 960, w, colors.bow)
    for (const [x, y, r] of [[120, 160, 30], [1090, 300, 22], [150, 1250, 26], [1070, 1230, 32]]) drawStar4(ctx, x, y, r, colors.lace)
  },
}

export default painter
