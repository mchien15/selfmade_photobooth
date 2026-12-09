// Stub, owned by Phase 02.
import type { BrowserEnvironment, CameraErrorKind } from '../contracts'

export function toCameraErrorKind(error: unknown): CameraErrorKind {
  if (!navigator.mediaDevices?.getUserMedia) return 'no-api'
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'not-allowed'
  if (name === 'NotFoundError') return 'not-found'
  if (name === 'NotReadableError') return 'not-readable'
  if (name === 'OverconstrainedError') return 'overconstrained'
  return 'unknown'
}

export function describeCameraError(
  kind: CameraErrorKind,
  _env: BrowserEnvironment,
): { message: string; action: 'retry' | 'upload' | 'open-in-browser' | null } {
  return { message: `Không bật được camera (${kind}).`, action: 'retry' }
}
