// Stub, owned by Phase 02. Minimal: getUserMedia on demand.
import { useCallback, useState } from 'react'
import type { CameraErrorKind } from '../contracts'
import { toCameraErrorKind } from './camera-errors'

type Status = 'idle' | 'starting' | 'live' | 'error'

export function useCamera(): {
  stream: MediaStream | null
  status: Status
  devices: MediaDeviceInfo[]
  error: CameraErrorKind | null
  start(): Promise<void>
  stop(): void
  switchDevice(deviceId: string): Promise<void>
} {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [error, setError] = useState<CameraErrorKind | null>(null)

  const open = useCallback(async (video: MediaTrackConstraints) => {
    try {
      setError(null)
      setStatus('starting')
      setStream(await navigator.mediaDevices.getUserMedia({ video, audio: false }))
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'))
      setStatus('live')
    } catch (e) {
      setError(toCameraErrorKind(e))
      setStatus('error')
    }
  }, [])

  const start = useCallback(() => open({ facingMode: 'user' }), [open])
  const switchDevice = useCallback(
    async (deviceId: string) => {
      stream?.getTracks().forEach((t) => t.stop())
      await open({ deviceId: { exact: deviceId } })
    },
    [open, stream],
  )
  const stop = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop())
    setStream(null)
    setStatus('idle')
  }, [stream])
  return { stream, status, devices, error, start, stop, switchDevice }
}
