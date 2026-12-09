import type { Ctx2D, FramePainter } from '../../../../contracts'
import { drawPlaid, drawStar5 } from '../../../motifs'
import { fillAll, slotMats, sparkles } from '../draw'

function waxSeal(ctx: Ctx2D, cx: number, cy: number, r: number, gold: string, dark: string) {
  ctx.fillStyle = gold
  ctx.beginPath()
  for (let i = 0; i < 16; i++) { // wavy rim
    const a = (i / 16) * Math.PI * 2
    const rr = r * (i % 2 ? 0.92 : 1.04)
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = dark
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = dark // pine tree: three stacked triangles and a trunk
  for (const [i, w] of [0.5, 0.65, 0.8].entries()) {
    const top = cy - r * 0.55 + i * r * 0.3
    ctx.beginPath()
    ctx.moveTo(cx, top)
    ctx.lineTo(cx + r * w * 0.6, top + r * 0.4)
    ctx.lineTo(cx - r * w * 0.6, top + r * 0.4)
    ctx.fill()
  }
  ctx.fillRect(cx - r * 0.06, cy + r * 0.45, r * 0.12, r * 0.18)
}

const painter: FramePainter = {
  paintBackground(ctx, { size, slots, colors }) {
    fillAll(ctx, size, colors.paper)
    const plaid = { base: colors.plaidBase, color: colors.plaidStripe, step: 60, width: 24 }
    drawPlaid(ctx, { x: 0, y: 0, width: size.width, height: 90 }, plaid)
    drawPlaid(ctx, { x: 0, y: 1635, width: size.width, height: 165 }, plaid)
    ctx.fillStyle = colors.gold
    ctx.fillRect(0, 90, size.width, 6)
    ctx.fillRect(0, 1629, size.width, 6)
    slotMats(ctx, slots, colors.gold, 8)
  },
  paintOverlay(ctx, { slots, colors }) {
    sparkles(ctx, slots, 12, 3, colors.gold)
    waxSeal(ctx, 600, 1718, 55, colors.gold, colors.paper)
    for (const [x, y] of [[100, 150], [1100, 150]]) drawStar5(ctx, x, y, 22, colors.gold)
  },
}

export default painter
