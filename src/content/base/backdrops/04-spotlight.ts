import type { BackdropDef } from '../../../contracts'
import { fillRadial, paintSoft } from '../paint-utils'

const backdrop: BackdropDef = {
  id: 'spotlight',
  name: 'Đèn sân khấu cổ điển',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    paintSoft(ctx, size, (ctx, size) => {
      ctx.fillStyle = '#100a08'
      ctx.fillRect(0, 0, size.width, size.height)
      fillRadial(ctx, size, 0.5, 0.4, [[0, '#f3e3c4'], [0.18, '#a98a62'], [0.45, '#3b2a20'], [0.75, '#120c0a']])
    })
  },
}

export default backdrop
