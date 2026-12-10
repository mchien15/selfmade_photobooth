import { useCallback, useEffect, useRef, useState } from 'react'
import type { BrowserEnvironment, CameraErrorKind } from '../contracts'
import { detectBrowserEnvironment } from './browser-environment'
import { toCameraErrorKind } from './camera-errors'

type Status = 'idle' | 'starting' | 'live' | 'error'

/**
 * No aspectRatio, min or exact: they make Safari and some webcams refuse.
 * iPhone and iPad get 4:3, their widest selfie view (the video then arrives portrait; trust videoWidth/videoHeight). Macs keep 16:9.
 * An iPad with a desktop user agent reports as a touch Mac.
 */
export function idealSize(env: Pick<BrowserEnvironment, 'os' | 'isTouch'> = detectBrowserEnvironment()) {
  const apple = env.os === 'ios' || (env.os === 'macos' && env.isTouch)
  return { width: { ideal: 1920 }, height: { ideal: apple ? 1440 : 1080 } }
}

/** Stops the old tracks first (WebKit bug 259364), then opens a new stream. Retries with plain `video: true` when the constraints are refused. */
export async function openStream(previous: MediaStream | null, video: MediaTrackConstraints): Promise<MediaStream> {
  previous?.getTracks().forEach((t) => t.stop())
  try {
    return await navigator.mediaDevices.getUserMedia({ video, audio: false })
  } catch (e) {
    if (toCameraErrorKind(e) !== 'overconstrained') throw e
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false })
  }
}

/** Like openStream, but if `generation` moved on while waiting (stop() or unmount), stops the new tracks and returns null. */
export async function openCurrent(
  generation: { current: number },
  previous: MediaStream | null,
  video: MediaTrackConstraints,
): Promise<MediaStream | null> {
  const id = generation.current
  const next = await openStream(previous, video)
  if (id === generation.current) return next
  next.getTracks().forEach((t) => t.stop())
  return null
}

/** `onError` receives the raw error (the /debug page prints its name). */
export function useCamera(options: { onError?: (error: unknown) => void } = {}): {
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
  const current = useRef<MediaStream | null>(null)
  const starting = useRef(false)
  const generation = useRef(0)
  const onError = useRef(options.onError)
  onError.current = options.onError

  const open = useCallback(async (video: MediaTrackConstraints) => {
    if (starting.current) return
    starting.current = true
    setError(null)
    setStatus('starting')
    try {
      const old = current.current
      current.current = null
      const next = await openCurrent(generation, old, video)
      if (!next) return
      current.current = next
      setStream(next)
      setStatus('live')
      // Labels are only filled in after permission is granted.
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'))
    } catch (e) {
      onError.current?.(e)
      setStream(null)
      setError(toCameraErrorKind(e))
      setStatus('error')
    } finally {
      starting.current = false
    }
  }, [])

  // A system-paused or unplugged camera ends or mutes the track: show "turn camera on again".
  useEffect(() => {
    const track = stream?.getVideoTracks()[0]
    if (!track) return
    const lost = () => {
      setError('not-readable')
      setStatus('error')
    }
    const back = () => {
      setError(null)
      setStatus('live')
    }
    track.addEventListener('ended', lost)
    track.addEventListener('mute', lost)
    track.addEventListener('unmute', back)
    return () => {
      track.removeEventListener('ended', lost)
      track.removeEventListener('mute', lost)
      track.removeEventListener('unmute', back)
    }
  }, [stream])

  // Release the camera when the screen unmounts.
  useEffect(
    () => () => {
      generation.current++
      current.current?.getTracks().forEach((t) => t.stop())
    },
    [],
  )

  const start = useCallback(() => open({ ...idealSize(), facingMode: 'user' }), [open])
  const switchDevice = useCallback((deviceId: string) => open({ ...idealSize(), deviceId: { exact: deviceId } }), [open])
  const stop = useCallback(() => {
    generation.current++
    current.current?.getTracks().forEach((t) => t.stop())
    current.current = null
    setStream(null)
    setStatus('idle')
  }, [])
  return { stream, status, devices, error, start, stop, switchDevice }
}
