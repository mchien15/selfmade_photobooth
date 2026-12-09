import type { BackdropDef } from '../../../contracts'
import { drawBow } from '../../motifs'

const backdrop: BackdropDef = {
  id: 'cream-curtain-bows',
  name: 'Rèm kem gắn nơ nhung',
  suggestedPresetId: 'warm-film',
  paint(ctx, { width, height }) {
    ctx.fillStyle = '#EFE8DC'
    ctx.fillRect(0, 0, width, height)
    // Vertical folds: a repeating light-dark-light gradient across the width.
    const fold = width / 14
    const g = ctx.createLinearGradient(0, 0, fold, 0)
    g.addColorStop(0, 'rgba(120,100,70,0.16)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.18)')
    g.addColorStop(1, 'rgba(120,100,70,0.16)')
    ctx.fillStyle = g
    for (let x = 0; x < width; x += fold) {
      ctx.save()
      ctx.translate(x, 0)
      ctx.fillRect(0, 0, fold, height)
      ctx.restore()
    }
    drawBow(ctx, width * 0.1, height * 0.22, width * 0.2, '#6B1A1E')
    drawBow(ctx, width * 0.92, height * 0.62, width * 0.2, '#2F4A33')
  },
}

export default backdrop
