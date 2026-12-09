import { NO_BACKDROP, type BackdropDef, type Ctx2D, type ParticleField, type ParticleSnapshot, type ParticleSpec, type ParticleState, type Size } from '../contracts'
import { seededRandom } from '../content/motifs'
import { getSprite } from './particle-sprites'

export const SNOW_SPEC: ParticleSpec = {
  kind: 'snow',
  count: 120,
  layer: 'back',
  colors: ['#FFF8F0'],
  sizeRange: [0.004, 0.012],
  speedRange: [0.05, 0.12],
  opacityRange: [0.6, 0.95],
  seed: 1,
}

/** No person mask to hide behind: snow goes in front, sparser, bigger and fainter. */
const FRONT_SNOW: ParticleSpec = {
  ...SNOW_SPEC,
  layer: 'front',
  count: 60,
  sizeRange: [0.007, 0.02],
  opacityRange: [0.3, 0.6],
}

const MAX_DT_S = 0.1
const WRAP = 1.1

interface Motion {
  x0: number
  y0: number
  speed: number
  swayAmp: number
  swayFreq: number
  phase: number
  baseOpacity: number
  twinkle: boolean
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function spawn(spec: ParticleSpec, rand: () => number): { state: ParticleState; motion: Motion } {
  const between = ([a, b]: [number, number]) => a + (b - a) * rand()
  let x = rand()
  let y = rand()
  if (spec.kind === 'bokeh') {
    // sides and top: x within 0.28 of an edge, y skewed upward
    const d = rand() ** 2 * 0.28
    x = rand() < 0.5 ? d : 1 - d
    y = rand() ** 1.6 * 0.8
  }
  const opacity = between(spec.opacityRange ?? [1, 1])
  return {
    state: {
      kind: spec.kind,
      layer: spec.layer,
      x,
      y,
      size: between(spec.sizeRange),
      opacity,
      color: spec.colors[Math.floor(rand() * spec.colors.length)] ?? '#ffffff',
      rotation: spec.kind === 'sparkle' ? rand() * Math.PI : 0,
    },
    motion: {
      x0: x,
      y0: y,
      speed: between(spec.speedRange),
      swayAmp: spec.kind === 'snow' ? 0.006 + rand() * 0.012 : 0,
      swayFreq: 0.6 + rand() * 1.2,
      phase: rand() * Math.PI * 2,
      baseOpacity: opacity,
      twinkle: spec.kind === 'sparkle',
    },
  }
}

export function createParticleField(specs: ParticleSpec[]): ParticleField {
  const particles = specs.flatMap((spec) => {
    const rand = seededRandom(spec.seed)
    return Array.from({ length: spec.count }, () => spawn(spec, rand))
  })
  // Positions are a pure function of accumulated clamped time, so any frame rate gives the same result.
  let elapsed = 0
  let last: number | null = null

  const place = () => {
    for (const { state, motion: m } of particles) {
      state.y = ((m.y0 + 0.05 + m.speed * elapsed) % WRAP) - 0.05
      state.x = m.x0 + Math.sin(elapsed * m.swayFreq + m.phase) * m.swayAmp
      if (m.twinkle) state.opacity = m.baseOpacity * (0.55 + 0.45 * Math.sin(elapsed * 2.4 + m.phase))
    }
  }

  const snapshot = (): ParticleSnapshot => particles.map((p) => ({ ...p.state }))

  return {
    step(nowMs) {
      const dt = last === null ? 0 : Math.min((nowMs - last) / 1000, MAX_DT_S)
      last = nowMs
      if (dt <= 0 || reducedMotion()) return
      elapsed += dt
      place()
    },
    draw(ctx, size, layer) {
      drawParticleSnapshot(ctx, size, snapshot(), layer)
    },
    snapshot,
  }
}

/** Redraws saved particles of one layer at any size: positions are 0-1, sizes are ratios of width. */
export function drawParticleSnapshot(ctx: Ctx2D, size: Size, snapshot: ParticleSnapshot, layer: 'back' | 'front'): void {
  ctx.save()
  for (const p of snapshot) {
    if (p.layer !== layer) continue
    const d = p.size * size.width
    ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity))
    ctx.globalCompositeOperation = p.kind === 'bokeh' ? 'screen' : 'source-over'
    const cx = p.x * size.width
    const cy = p.y * size.height
    const sprite = getSprite(p.kind, p.color)
    if (p.rotation) {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(p.rotation)
      ctx.drawImage(sprite, -d / 2, -d / 2, d, d)
      ctx.restore()
    } else {
      ctx.drawImage(sprite, cx - d / 2, cy - d / 2, d, d)
    }
  }
  ctx.restore()
}

export function particleSpecsFor(backdrop: BackdropDef | null, snowEnabled: boolean, hasSegmentation: boolean): ParticleSpec[] {
  const specs = [...(backdrop?.particles ?? [])]
  // The back layer only shows through a virtual backdrop.
  const behindPerson = hasSegmentation && backdrop !== null && backdrop.id !== NO_BACKDROP
  if (snowEnabled) specs.push(behindPerson ? SNOW_SPEC : FRONT_SNOW)
  return specs
}
