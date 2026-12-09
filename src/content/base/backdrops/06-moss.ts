import type { BackdropDef } from '../../../contracts'
import { fillRadial, paintBlotches } from '../paint-utils'

const backdrop: BackdropDef = {
  id: 'moss',
  name: 'Xanh rêu',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    ctx.fillStyle = '#1d3020'
    ctx.fillRect(0, 0, size.width, size.height)
    fillRadial(ctx, size, 0.5, 0.45, [[0, '#5a7a48'], [0.5, '#3b5a35'], [1, '#17261a']])
    paintBlotches(ctx, size, { seed: 606, count: 60, colors: ['#6f8f58', '#243d27'], alpha: 0.25, radius: [0.04, 0.14] })
  },
}

export default backdrop
