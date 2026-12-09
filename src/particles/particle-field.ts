// Stub, owned by Phase 10: empty field, draws nothing. Keep these signatures.
import type { BackdropDef, ParticleField, ParticleSnapshot, ParticleSpec, Size, Ctx2D } from '../contracts'

export const SNOW_SPEC: ParticleSpec = {
  kind: 'snow',
  count: 80,
  layer: 'back',
  colors: ['#ffffff'],
  sizeRange: [0.004, 0.012],
  speedRange: [0.05, 0.12],
  seed: 1,
}

export function createParticleField(_specs: ParticleSpec[]): ParticleField {
  return { step() {}, draw() {}, snapshot: () => [] }
}

export function drawParticleSnapshot(_ctx: Ctx2D, _size: Size, _snapshot: ParticleSnapshot, _layer: 'back' | 'front'): void {}

export function particleSpecsFor(_backdrop: BackdropDef | null, _snowEnabled: boolean, _hasSegmentation: boolean): ParticleSpec[] {
  return []
}
