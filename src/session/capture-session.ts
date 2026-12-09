// Stub, owned by Phase 07.
import { DEFAULT_COUNTDOWN, DEFAULT_PRESET, NO_BACKDROP, type SessionSettings } from '../contracts'
import { colorPresets } from '../pipeline/presets'

export function createDefaultSettings(): SessionSettings {
  return {
    frameId: '',
    colorwayId: '',
    backdropId: NO_BACKDROP,
    presetId: DEFAULT_PRESET,
    smoothing: colorPresets.find((p) => p.id === DEFAULT_PRESET)!.defaultSmoothing,
    mirror: true,
    countdownSeconds: DEFAULT_COUNTDOWN,
    fieldValues: {},
    snowEnabled: false,
    glow: false,
    stickers: [],
  }
}
