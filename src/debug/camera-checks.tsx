import { useEffect, useRef, useState } from 'react'
import { buildEscapeUrl, detectBrowserEnvironment, spyInApp } from '../camera/browser-environment'
import { CameraPicker } from '../camera/camera-picker'
import { PhotoUpload } from '../camera/photo-upload'
import { useCamera } from '../camera/use-camera'
import { DebugSection } from './debug-section'

const page = () => location.href
const json = (v: unknown) => JSON.stringify(v)

function staticReport(): string {
  const ua = navigator.userAgent
  const spy = spyInApp(ua)
  const env = detectBrowserEnvironment(ua, page())
  let canShare = 'n/a'
  try {
    canShare = String(navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) ?? 'no canShare')
  } catch (e) {
    canShare = `error ${(e as Error).name}`
  }
  return [
    `userAgent: ${ua}`,
    `inapp-spy: ${spy.isInApp ? spy.name : 'not in-app'}`,
    `env: os=${env.os} inApp=${env.inAppName ?? 'none'} touch=${env.isTouch} escapeUrl=${env.escapeUrl ?? 'null'}`,
    `isSecureContext: ${window.isSecureContext}`,
    `mediaDevices: ${!!navigator.mediaDevices}`,
    `navigator.canShare(files): ${canShare}`,
    `supportedConstraints: ${json(navigator.mediaDevices?.getSupportedConstraints?.() ?? null)}`,
    `inner: ${innerWidth}×${innerHeight} screen: ${screen.width}×${screen.height} dpr: ${devicePixelRatio}`,
  ].join('\n')
}

// One link per escape scheme, so every scheme can be tried on the phone.
const ESCAPE_TRIES = [
  ['x-safari-https (iOS)', { os: 'ios', inAppName: 'Facebook' }],
  ['instagram://extbrowser (iOS)', { os: 'ios', inAppName: 'Instagram' }],
  ['intent:// (Android)', { os: 'android', inAppName: 'Facebook' }],
] as const

export function CameraChecks() {
  const [rawError, setRawError] = useState('none')
  const { stream, status, devices, error, start, switchDevice } = useCamera({
    onError: (e) => setRawError(e instanceof Error ? `${e.name}: ${e.message}` : String(e)),
  })
  const video = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState('n/a')
  const [track, setTrack] = useState('n/a')
  const [uploaded, setUploaded] = useState('n/a')
  useEffect(() => {
    const v = video.current
    if (!v || !stream) return
    v.srcObject = stream
    const read = () => setSize(`${v.videoWidth}×${v.videoHeight}`)
    v.onloadedmetadata = read
    v.onresize = read
    const t = stream.getVideoTracks()[0]
    setTrack(`capabilities: ${json(t.getCapabilities?.())}\nsettings: ${json(t.getSettings())}`)
  }, [stream])

  const report = [
    staticReport(),
    `status: ${status}`,
    `cameraError: ${error ?? 'none'} (${rawError})`,
    `videoWidth×videoHeight: ${size}`,
    `devices: ${devices.length ? devices.map((d) => d.label || '(no label)').join(' | ') : 'n/a'}`,
    `upload: ${uploaded}`,
    track,
  ].join('\n')

  return (
    <DebugSection title="Camera" report={report}>
      <button onClick={() => void start()} className="rounded border px-3 py-1">
        Bật camera
      </button>
      <CameraPicker
        devices={devices}
        deviceId={stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null}
        onChange={(id) => void switchDevice(id)}
      />
      <video ref={video} autoPlay muted playsInline className="mt-2 w-48" />
      <ul className="mt-2 text-sm">
        {ESCAPE_TRIES.map(([label, env]) => (
          <li key={label}>
            <a className="underline" href={buildEscapeUrl(env, page()) ?? '#'}>
              {label}
            </a>
          </li>
        ))}
        <li>
          <a
            className="underline"
            href="#"
            onClick={(e) => {
              e.preventDefault()
              window.open(buildEscapeUrl(ESCAPE_TRIES[0][1], page()) ?? '', '_blank')
            }}
          >
            x-safari-https via window.open (iOS)
          </a>
        </li>
      </ul>
      <div className="mt-2">
        <PhotoUpload onPhotos={(p) => setUploaded(`${p.length} ảnh ${p.map((b) => `${b.width}×${b.height}`).join(', ')}`)} />
      </div>
    </DebugSection>
  )
}
