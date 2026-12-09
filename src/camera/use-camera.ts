// Stub, owned by Phase 02. Minimal: getUserMedia on demand, error mapped to CameraErrorKind.
import { useCallback, useState } from 'react'
import type { CameraErrorKind } from '../contracts'

export function cameraErrorKind(e: unknown): CameraErrorKind {
  if (!navigator.mediaDevices?.getUserMedia) return 'no-api'
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'not-allowed'
  if (name === 'NotFoundError') return 'not-found'
  if (name === 'NotReadableError') return 'not-readable'
  if (name === 'OverconstrainedError') return 'overconstrained'
  return 'unknown'
}

export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<CameraErrorKind | null>(null)
  const start = useCallback(async () => {
    try {
      setError(null)
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }))
    } catch (e) {
      setError(cameraErrorKind(e))
    }
  }, [])
  const stop = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop())
    setStream(null)
  }, [stream])
  return { stream, error, start, stop }
}
