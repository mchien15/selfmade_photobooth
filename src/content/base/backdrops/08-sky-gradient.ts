import type { BackdropDef } from '../../../contracts'
import { paintBlotches, paintSoft } from '../paint-utils'

const backdrop: BackdropDef = {
  id: 'sky-gradient',
  name: 'Gradient trời xanh tím',
  suggestedPresetId: 'clear',
  paint(ctx, size) {
    paintSoft(ctx, size, (ctx, size) => {
      const g = ctx.createLinearGradient(0, 0, 0, size.height)
      g.addColorStop(0, '#7fb0f0')
      g.addColorStop(0.55, '#a9a8ee')
      g.addColorStop(1, '#dccbf4')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, size.width, size.height)
      paintBlotches(ctx, size, { seed: 808, count: 14, colors: ['#ffffff'], alpha: 0.22, radius: [0.06, 0.16] })
    })
  },
}

export default backdrop
