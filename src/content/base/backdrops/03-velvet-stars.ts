import type { BackdropDef, Ctx2D, Size } from '../../../contracts'
import { drawStar4, drawStar5, seededRandom } from '../../motifs'
import { paintSoft } from '../paint-utils'

const FOLD = 0.065 // fold width as a ratio of image width

/** Wine-red velvet with vertical folds and scattered gold stars. Phase 11 reuses it. */
export function paintVelvetStars(ctx: Ctx2D, size: Size): void {
  const { width: w, height: h } = size
  paintSoft(ctx, size, (ctx, size) => {
    const { width: w, height: h } = size
    const folds = ctx.createLinearGradient(0, 0, w, 0)
    const n = Math.ceil(1 / FOLD)
    for (let i = 0; i <= n; i++) {
      folds.addColorStop(Math.min(1, i * FOLD), i % 2 ? '#521216' : '#7c2227')
      if (i < n) folds.addColorStop(Math.min(1, (i + 0.5) * FOLD), '#6B1A1E')
    }
    ctx.fillStyle = folds
    ctx.fillRect(0, 0, w, h)
    const shade = ctx.createLinearGradient(0, 0, 0, h) // darker toward the bottom, behind the shoulders
    shade.addColorStop(0, 'rgba(0,0,0,0)')
    shade.addColorStop(1, 'rgba(20,0,2,0.45)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  })

  const rnd = seededRandom(303)
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w
    const y = rnd() * h
    const r = w * (0.008 + rnd() * 0.016)
    if (i % 3 === 0) drawStar4(ctx, x, y, r * 1.4, '#F3DC8A')
    else drawStar5(ctx, x, y, r, '#D4AF37')
  }
}

const backdrop: BackdropDef = {
  id: 'velvet-stars',
  name: 'Nhung đỏ rượu sao vàng',
  suggestedPresetId: 'warm-film',
  paint: paintVelvetStars,
}

export default backdrop
