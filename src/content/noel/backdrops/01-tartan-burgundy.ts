import type { BackdropDef } from '../../../contracts'
import { drawPlaid } from '../../motifs'
import { vignette } from '../paint-helpers'

const backdrop: BackdropDef = {
  id: 'tartan-burgundy',
  name: 'Tartan đỏ rượu rêu',
  suggestedPresetId: 'warm-film',
  paint(ctx, { width, height }) {
    const step = width * 0.16 // ~0.8 of a face width: 4-5 checks across a head
    const rect = { x: 0, y: 0, width, height }
    ctx.fillStyle = '#7A1E2A'
    ctx.fillRect(0, 0, width, height)
    drawPlaid(ctx, rect, { color: '#2F4A33', step, width: step * 0.42 })
    drawPlaid(ctx, rect, { color: '#3B2420', step: step / 2, width: step * 0.06 })
    ctx.save()
    ctx.globalAlpha = 0.9
    drawPlaid(ctx, { x: step * 0.55, y: step * 0.55, width: width - step * 0.55, height: height - step * 0.55 }, { color: '#D4AF37', step, width: Math.max(1, step * 0.02) })
    ctx.restore()
    vignette(ctx, { width, height }, 0.55, '20,8,8')
  },
}

export default backdrop
