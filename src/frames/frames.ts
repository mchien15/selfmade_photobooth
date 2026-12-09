// Stub, owned by Phase 05. Keep these signatures.
import type { FrameDef, FramePainter, LoadedFrame } from '../contracts'

export type { LoadedFrame } from '../contracts'

export interface FrameParts {
  json: FrameDef
  painter?: FramePainter
  backgroundUrl?: string
}

/** null = invalid frame (Phase 05 validates). */
export function loadFrame({ json, painter, backgroundUrl }: FrameParts): LoadedFrame | null {
  if (!json || !Array.isArray(json.slots)) return null
  return { ...json, painter: painter ?? {}, backgroundUrl }
}

export const shotCount = (frame: FrameDef) => new Set(frame.slots.map((s, i) => s.shotIndex ?? i)).size

/** Width / height of the first slot showing `shotIndex`. */
export function slotAspect(frame: FrameDef, shotIndex: number): number {
  const slot = frame.slots.find((s, i) => (s.shotIndex ?? i) === shotIndex) ?? frame.slots[0]
  return slot.width / slot.height
}
