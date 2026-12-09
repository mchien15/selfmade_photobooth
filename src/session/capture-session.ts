// Stub, owned by Phase 07.
import { DEFAULT_COUNTDOWN, DEFAULT_PRESET, NO_BACKDROP, type SessionSettings } from '../contracts'

export function createDefaultSettings(): SessionSettings {
  return {
    frameId: '',
    colorwayId: '',
    backdropId: NO_BACKDROP,
    presetId: DEFAULT_PRESET,
    smoothing: 30,
    mirror: true,
    countdownSeconds: DEFAULT_COUNTDOWN,
    fieldValues: {},
    snowEnabled: false,
    glow: false,
    stickers: [],
  }
}
