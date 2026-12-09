import type { BackdropDef } from '../../../contracts'
import { drawBow } from '../../motifs'

const backdrop: BackdropDef = {
  id: 'pink-burgundy-bows',
  name: 'Hồng nơ đỏ rượu',
  suggestedPresetId: 'rosy-bright',
  paint(ctx, { width, height }) {
    ctx.fillStyle = '#F2D0D4'
    ctx.fillRect(0, 0, width, height)
    for (const [x, y, r, c] of [[0.2, 0.3, 0.5, 'rgba(255,255,255,0.35)'], [0.8, 0.7, 0.55, 'rgba(232,170,180,0.3)']] as const) {
      const g = ctx.createRadialGradient(width * x, height * y, 0, width * x, height * y, width * r)
      g.addColorStop(0, c)
      g.addColorStop(1, 'rgba(242,208,212,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, width, height)
    }
    drawBow(ctx, width * 0.14, height * 0.3, width * 0.22, '#7A1E2A', '#5A141E')
    drawBow(ctx, width * 0.86, height * 0.3, width * 0.22, '#7A1E2A', '#5A141E')
  },
}

export default backdrop
