import type { BackdropDef } from '../../../contracts'
import { paintBlotches, paintSoft } from '../paint-utils'
import { seededRandom } from '../../motifs'

const backdrop: BackdropDef = {
  id: 'terracotta',
  name: 'Đất nung',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    paintSoft(ctx, size, (ctx, size) => {
      ctx.fillStyle = '#b85c3c'
      ctx.fillRect(0, 0, size.width, size.height)
      paintBlotches(ctx, size, { seed: 707, count: 40, colors: ['#cf7650', '#9a4a30'], alpha: 0.3, radius: [0.03, 0.12] })
    })
    const rnd = seededRandom(7)
    ctx.fillStyle = 'rgba(70,30,15,0.18)'
    const speck = Math.max(1, size.width / 900)
    for (let i = 0; i < 1500; i++) ctx.fillRect(rnd() * size.width, rnd() * size.height, speck, speck)
  },
}

export default backdrop
