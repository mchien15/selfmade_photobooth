// Stub, owned by Phase 02: minimal "Bật camera" button.
import { useEffect, useRef, useState } from 'react'
import { useCamera } from '../camera/use-camera'
import { DebugSection } from './debug-section'

export function CameraChecks() {
  const { stream, error, start } = useCamera()
  const video = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState('')
  useEffect(() => {
    const v = video.current
    if (!v || !stream) return
    v.srcObject = stream
    v.onloadedmetadata = () => setSize(`${v.videoWidth}×${v.videoHeight}`)
  }, [stream])
  return (
    <DebugSection title="Camera" report={`error: ${error ?? 'none'}\nvideo: ${size || 'n/a'}`}>
      <button onClick={() => void start()} className="rounded border px-3 py-1">Bật camera</button>
      <video ref={video} autoPlay muted playsInline className="mt-2 w-48" />
    </DebugSection>
  )
}
