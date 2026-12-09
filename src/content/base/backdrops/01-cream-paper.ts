// Sample backdrop: copy this file to add one. Name it `NN-slug.ts`; NN sets the order. No other file changes.
import type { BackdropDef } from '../../../contracts'

const backdrop: BackdropDef = {
  id: 'cream-paper',
  name: 'Giấy kem',
  paint(ctx, size) {
    ctx.fillStyle = '#f3e9d8'
    ctx.fillRect(0, 0, size.width, size.height)
  },
}

export default backdrop
