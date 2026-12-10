import type { BackdropDef } from '../../../contracts'
import { drawStringLights } from '../../motifs'
import { vignette } from '../paint-helpers'

const backdrop: BackdropDef = {
  id: 'moss-string-lights',
  name: 'Xanh rêu dây đèn',
  suggestedPresetId: 'warm-film',
  paint(ctx, { width, height }) {
    ctx.fillStyle = '#2F4A33'
    ctx.fillRect(0, 0, width, height)
    vignette(ctx, { width, height }, 0.6, '10,20,12')
    const bulb = width * 0.018
    const wire = '#1c1c1c'
    drawStringLights(ctx, { x: -width * 0.02, y: height * 0.1 }, { x: width * 1.02, y: height * 0.1 }, height * 0.08, 14, bulb, ['#FFD27A'], wire)
    drawStringLights(ctx, { x: -width * 0.02, y: height * 0.2 }, { x: width * 0.55, y: height * 0.05 }, height * 0.1, 8, bulb, ['#FFD27A', '#FFE9B0'], wire)
    drawStringLights(ctx, { x: width * 0.45, y: height * 0.05 }, { x: width * 1.02, y: height * 0.22 }, height * 0.1, 8, bulb, ['#FFE9B0', '#FFD27A'], wire)
  },
}

export default backdrop
