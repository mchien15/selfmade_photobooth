import type { BackdropDef } from '../../../contracts'
import { drawBow, drawCandyCane, drawHolly, drawOrnament, drawStar5, seededRandom } from '../../motifs'

type Motif = (ctx: Parameters<BackdropDef['paint']>[0], x: number, y: number, s: number) => void

const MOTIFS: Motif[] = [
  (c, x, y, s) => drawBow(c, x, y, s, '#A8282A'),
  (c, x, y, s) => drawCandyCane(c, x, y, s, '#A8282A'),
  (c, x, y, s) => drawOrnament(c, x, y, s * 0.35, '#A8282A', '#C8A050'),
  (c, x, y, s) => drawHolly(c, x, y, s, '#3A5A3A', '#A8282A'),
  (c, x, y, s) => drawStar5(c, x, y, s * 0.5, '#C8A050'),
]

/** Motif positions and sizes in unit-square fractions, so the layout does not depend on pixel size. */
export function giftWrapLayout(): { x: number; y: number; size: number }[] {
  // Poisson-ish scatter: reject points closer than minDist, fixed attempts so it always ends.
  const rand = seededRandom(909)
  const minDist = 0.2
  const placed: { x: number; y: number }[] = []
  for (let i = 0; i < 400 && placed.length < 30; i++) {
    const p = { x: rand(), y: rand() }
    if (placed.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= minDist)) placed.push(p)
  }
  return placed.map((p) => ({ ...p, size: 0.06 + rand() * 0.04 }))
}

const backdrop: BackdropDef = {
  id: 'gift-wrap-cream',
  name: 'Giấy gói quà kem',
  suggestedPresetId: 'warm-film',
  paint(ctx, { width, height }) {
    ctx.fillStyle = '#E8DCC8'
    ctx.fillRect(0, 0, width, height)
    giftWrapLayout().forEach((p, i) => MOTIFS[i % MOTIFS.length](ctx, p.x * width, p.y * height, width * p.size))
  },
}

export default backdrop
