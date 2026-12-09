import type { BackdropDef } from '../../../contracts'

const backdrop: BackdropDef = {
  id: 'cream-polka',
  name: 'Kem chấm bi nâu',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    ctx.fillStyle = '#f2e4cc'
    ctx.fillRect(0, 0, size.width, size.height)
    ctx.fillStyle = '#8a5a3c'
    const step = size.width * 0.07 // dots sit on a staggered grid, 7% of the width apart
    for (let row = 0; row * step * 0.5 < size.height + step; row++) {
      for (let x = (row % 2) * step * 0.5 - step; x < size.width + step; x += step) {
        ctx.beginPath()
        ctx.arc(x, row * step * 0.5, step * 0.17, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  },
}

export default backdrop
