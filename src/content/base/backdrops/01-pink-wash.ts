import type { BackdropDef } from '../../../contracts'
import { fillRadial, paintBlotches } from '../paint-utils'

const backdrop: BackdropDef = {
  id: 'pink-wash',
  name: 'Hồng loang',
  suggestedPresetId: 'rosy-bright',
  paint(ctx, size) {
    ctx.fillStyle = '#f4bcc8'
    ctx.fillRect(0, 0, size.width, size.height)
    fillRadial(ctx, size, 0.5, 0.4, [[0, 'rgba(255,236,240,0.9)'], [1, 'rgba(240,160,184,0.5)']])
    paintBlotches(ctx, size, { seed: 11, count: 40, colors: ['#fbd9e1', '#ee9fb4', '#f8c7d2'], alpha: 0.35, radius: [0.1, 0.3] })
  },
}

export default backdrop
