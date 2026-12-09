import type { BackdropDef } from '../../../contracts'
import { drawSnowflake, drawStar4, seededRandom } from '../../motifs'
import { verticalGradient } from '../paint-helpers'

const backdrop: BackdropDef = {
  id: 'ice-blue-sparkle',
  name: 'Xanh băng lấp lánh',
  suggestedPresetId: 'clear',
  paint(ctx, size) {
    const { width, height } = size
    verticalGradient(ctx, size, [[0, '#D4E6F4'], [1, '#BCD6EC']])
    const rand = seededRandom(707)
    for (let i = 0; i < 26; i++) drawStar4(ctx, rand() * width, rand() * height, width * (0.006 + rand() * 0.012), 'rgba(255,255,255,0.85)')
    ctx.globalAlpha = 0.7
    drawSnowflake(ctx, width * 0.08, height * 0.14, width * 0.07, '#C9D3DE')
    drawSnowflake(ctx, width * 0.93, height * 0.88, width * 0.08, '#C9D3DE')
    ctx.globalAlpha = 1
  },
  particles: [
    {
      kind: 'sparkle',
      count: 16,
      layer: 'back',
      colors: ['#FFFFFF'],
      sizeRange: [0.01, 0.022],
      speedRange: [0.02, 0.05],
      opacityRange: [0.5, 1],
      seed: 707,
    },
  ],
}

export default backdrop
