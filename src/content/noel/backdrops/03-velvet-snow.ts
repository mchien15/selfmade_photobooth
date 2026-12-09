import type { BackdropDef } from '../../../contracts'
import { paintVelvetStars } from '../../base/backdrops/03-velvet-stars'

const backdrop: BackdropDef = {
  id: 'velvet-snow',
  name: 'Nhung đỏ tuyết rơi',
  suggestedPresetId: 'warm-film',
  paint: paintVelvetStars,
  particles: [
    {
      kind: 'sparkle',
      count: 10,
      layer: 'back',
      colors: ['#F3DC8A', '#D4AF37'],
      sizeRange: [0.01, 0.022],
      speedRange: [0.02, 0.05],
      opacityRange: [0.5, 1],
      seed: 303,
    },
  ],
}

export default backdrop
