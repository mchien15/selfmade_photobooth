import type { BackdropDef } from '../../../contracts'
import { verticalGradient } from '../paint-helpers'

const backdrop: BackdropDef = {
  id: 'tree-lights-bokeh',
  name: 'Đèn thông lung linh',
  suggestedPresetId: 'warm-film',
  paint(ctx, size) {
    verticalGradient(ctx, size, [[0, '#2A1712'], [1, '#120A08']])
  },
  // Still bokeh: a speed of 0 means nothing wraps and pops at the top.
  particles: [
    {
      kind: 'bokeh',
      count: 32,
      layer: 'back',
      colors: ['#FFD9A0', '#F6C27A', '#F2C4C8'],
      sizeRange: [0.03, 0.09],
      speedRange: [0, 0],
      opacityRange: [0.3, 0.7],
      seed: 202,
    },
  ],
}

export default backdrop
