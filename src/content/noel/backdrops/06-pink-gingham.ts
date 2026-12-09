import type { BackdropDef } from '../../../contracts'
import { drawPlaid } from '../../motifs'

const backdrop: BackdropDef = {
  id: 'pink-gingham',
  name: 'Gingham hồng kem',
  suggestedPresetId: 'rosy-bright',
  paint(ctx, { width, height }) {
    const step = width * 0.1 // checks ~0.5 of a face width
    drawPlaid(ctx, { x: 0, y: 0, width, height }, { base: '#FBF2EF', color: '#E3A9B4', step, width: step / 2 })
  },
  particles: [
    {
      kind: 'sparkle',
      count: 14,
      layer: 'back',
      colors: ['#D4AF37'],
      sizeRange: [0.012, 0.025],
      speedRange: [0.02, 0.05],
      opacityRange: [0.5, 1],
      seed: 606,
    },
  ],
}

export default backdrop
