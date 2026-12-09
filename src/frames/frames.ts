// Stub, owned by Phase 05. Keep these signatures.
import type { FrameDef, FramePainter } from '../contracts'

export interface LoadedFrame extends FrameDef {
  painter: FramePainter
  /** URL of `background` when the frame is a PNG. */
  backgroundUrl?: string
}

export interface FrameParts {
  json: FrameDef
  painter?: FramePainter
  backgroundUrl?: string
}

export function loadFrame({ json, painter, backgroundUrl }: FrameParts): LoadedFrame {
  return { ...json, painter: painter ?? {}, backgroundUrl }
}
