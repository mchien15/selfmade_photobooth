import type { BackdropDef } from '../../../contracts'
import { drawStar4, seededRandom } from '../../motifs'

const backdrop: BackdropDef = {
  id: 'starry-night',
  name: 'Đêm đen có sao',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    ctx.fillStyle = '#0E0E12'
    ctx.fillRect(0, 0, size.width, size.height)
    const rnd = seededRandom(505)
    for (let i = 0; i < 260; i++) {
      const x = rnd() * size.width
      const y = rnd() * size.height
      const r = size.width * (0.0012 + rnd() * rnd() * 0.004)
      const color = i % 5 === 0 ? '#ffe9b0' : '#f4f1ea'
      if (i % 17 === 0) drawStar4(ctx, x, y, r * 4, color)
      else {
        ctx.globalAlpha = 0.5 + rnd() * 0.5
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }
    }
  },
}

export default backdrop
