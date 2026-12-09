import { useEffect, useMemo, useRef, useState, type ActionDispatch, type CSSProperties } from 'react'
import { detectBrowserEnvironment } from '../camera/browser-environment'
import { describeCameraError } from '../camera/camera-errors'
import { CameraPicker } from '../camera/camera-picker'
import { PhotoUpload } from '../camera/photo-upload'
import { useCamera } from '../camera/use-camera'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { NO_BACKDROP, type CapturedShot, type PersonMask, type PersonSegmenter, type SeasonPack, type Size } from '../contracts'
import { shotCount, slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'
import { createPipeline } from '../pipeline/create-pipeline'
import { colorPresets } from '../pipeline/presets'
import { startPreviewLoop } from '../pipeline/preview-loop'
import { createParticleField, particleSpecsFor } from '../particles/particle-field'
import { createPersonSegmenter } from '../segmentation/person-segmenter'
import { SeasonDecor } from '../season/season-decor'
import { SnowToggle } from '../season/snow-toggle'
import { retakeTarget, type CaptureAction, type CaptureSessionState } from '../session/capture-session'
import { useShortcuts } from '../session/use-shortcuts'
import { CountdownOverlay } from '../ui/countdown-overlay'
import { OptionList, type OptionGroup } from '../ui/option-list'
import { ShotStrip } from '../ui/shot-strip'
import { TipCard } from '../ui/tip-card'

const PREVIEW_WIDTH = 720
const COUNTDOWNS = [3, 5, 10] as const

function useStoredFlag(key: string, initial: boolean): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored === null ? initial : stored === '1'
    } catch {
      return initial
    }
  })
  return [
    value,
    (next) => {
      setValue(next)
      try {
        localStorage.setItem(key, next ? '1' : '0')
      } catch {
        // Private mode: the choice just is not remembered.
      }
    },
  ]
}

interface Props {
  packs: SeasonPack[]
  session: CaptureSessionState
  dispatch: ActionDispatch<[CaptureAction]>
}

export function CaptureScreen({ packs, session, dispatch }: Props) {
  const { settings, shots, activeShotIndex } = session
  const env = useMemo(() => detectBrowserEnvironment(), [])
  const camera = useCamera()
  const [count, setCount] = useState<number | null>(null)
  const [flashKey, setFlashKey] = useState(0)
  const [screenLight, setScreenLight] = useStoredFlag('screenLight', false)
  const [tipSeen, setTipSeen] = useStoredFlag('reactionsTipSeen', false)
  const [segmenter, setSegmenter] = useState<PersonSegmenter | null>(null)
  const [segmenterFailed, setSegmenterFailed] = useState(false)
  const [smoothingDeferred, setSmoothingDeferred] = useState(false)

  const frames = packs.flatMap((p) => p.frames)
  const frame = frames.find((f) => f.id === settings.frameId)
  const backdrops = packs.flatMap((p) => p.backdrops)
  const backdrop = backdrops.find((b) => b.id === settings.backdropId) ?? null
  const hasBackdrop = backdrop !== null
  const aspect = frame ? slotAspect(frame, activeShotIndex) : 1.5
  const size: Size = useMemo(() => ({ width: PREVIEW_WIDTH, height: Math.round(PREVIEW_WIDTH / aspect) }), [aspect])
  const needsTip = (env.os === 'macos' && !env.isTouch) || env.os === 'ios'
  const tipOpen = needsTip && !tipSeen

  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const maskRef = useRef<PersonMask | null>(null)
  const backdropCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const segmenterRef = useRef<PersonSegmenter | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const pipeline = useMemo(() => createPipeline(), [])
  // 'basic' = no WebGL2: color presets only, no smoothing, no virtual backdrop.
  const colorOnly = pipeline.mode === 'basic'
  const particles = useMemo(
    () => createParticleField(particleSpecsFor(backdrop, settings.snowEnabled, hasBackdrop && !!segmenter)),
    [backdrop, settings.snowEnabled, hasBackdrop, segmenter],
  )
  // The preview loop reads the latest values from here, so it does not restart on every change.
  const live = useRef({ settings, aspect, particles, hasBackdrop })
  live.current = { settings, aspect, particles, hasBackdrop }
  streamRef.current = camera.stream

  // Camera is asked for only here, after the start screen's button was pressed.
  useEffect(() => {
    void camera.start()
    return () => streamRef.current?.getTracks().forEach((t) => t.stop())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, [])

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = camera.stream
  }, [camera.stream])

  useEffect(() => {
    const stage = stageRef.current!
    pipeline.canvas.className = 'absolute inset-0 h-full w-full'
    stage.prepend(pipeline.canvas)
    return () => {
      pipeline.canvas.remove()
      pipeline.dispose()
    }
  }, [pipeline])

  // Load the segmentation model only when a virtual backdrop is chosen.
  useEffect(() => {
    if (!hasBackdrop || segmenter || segmenterFailed) return
    let cancelled = false
    createPersonSegmenter().then(
      // Never close here: the instance is shared, a later effect run may hold the same one.
      (s) => {
        if (cancelled) return
        segmenterRef.current = s
        setSegmenter(s)
      },
      () => {
        if (cancelled) return
        setSegmenterFailed(true)
        dispatch({ type: 'select-backdrop', backdrop: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [hasBackdrop, segmenter, segmenterFailed, dispatch])
  useEffect(() => () => segmenterRef.current?.close(), [])

  useEffect(() => {
    let cancelled = false
    backdropCanvasRef.current = null
    void paintBackdrop(backdrop, size).then((c) => {
      if (!cancelled) backdropCanvasRef.current = c
    })
    return () => {
      cancelled = true
    }
  }, [backdrop, size])

  useEffect(() => {
    const video = videoRef.current!
    return startPreviewLoop({
      video,
      pipeline,
      overlay: overlayRef.current!,
      particles,
      size,
      onSmoothingDeferred: () => setSmoothingDeferred(true),
      getInput: () => {
        const { settings: s, aspect: a, hasBackdrop: withBackdrop } = live.current
        const sourceSize = video.videoWidth ? { width: video.videoWidth, height: video.videoHeight } : { width: 1280, height: 720 }
        if (withBackdrop && segmenterRef.current && video.readyState >= 2) {
          maskRef.current = segmenterRef.current.segment(video, performance.now()) ?? maskRef.current
        } else if (!withBackdrop) maskRef.current = null
        return {
          source: video,
          sourceSize,
          crop: coverCrop(sourceSize, a),
          mirror: s.mirror,
          presetId: s.presetId,
          smoothing: s.smoothing,
          personMask: maskRef.current,
          backdrop: backdropCanvasRef.current,
          glow: s.glow,
        }
      },
    })
  }, [pipeline, particles, size])

  async function takeShot() {
    const video = videoRef.current!
    if (video.readyState < 2 || !video.videoWidth) return
    const image = await createImageBitmap(video).catch(() => null)
    if (!image) return
    setFlashKey((k) => k + 1)
    dispatch({
      type: 'capture',
      shot: { shotIndex: activeShotIndex, image, mirror: settings.mirror, mask: hasBackdrop ? maskRef.current : null, particles: particles.snapshot() },
    })
  }

  useEffect(() => {
    if (count === null) return
    if (count === 0) {
      setCount(null)
      void takeShot()
      return
    }
    const timer = setTimeout(() => setCount(count - 1), 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- takeShot reads the latest render on purpose
  }, [count])

  const canShoot = camera.status === 'live' && count === null && !tipOpen
  const startCountdown = () => canShoot && setCount(settings.countdownSeconds)
  const retake = (index: number) => {
    if (!canShoot) return
    dispatch({ type: 'retake', index })
    setCount(settings.countdownSeconds)
  }
  useShortcuts({
    onShoot: startCountdown,
    onCancel: () => setCount(null),
    onRetake: () => {
      const target = retakeTarget(session)
      if (target !== null) retake(target)
    },
  })

  async function addPhotos(photos: ImageBitmap[]) {
    // All slots filled means a retake: one photo replaces the selected slot.
    const free = shots.includes(null) ? shots.filter((s) => !s).length : 1
    photos.slice(free).forEach((p) => p.close())
    const shotsFromPhotos: CapturedShot[] = photos.slice(0, free).map((image, i) => ({
      shotIndex: i,
      image,
      mirror: false,
      mask: hasBackdrop ? (segmenterRef.current?.segment(image, performance.now()) ?? null) : null,
      particles: particles.snapshot(),
    }))
    dispatch({ type: 'add-photos', shots: shotsFromPhotos })
  }

  const frameGroups: OptionGroup[] = packs
    .filter((p) => p.frames.length)
    .map((p) => ({ label: packs.length > 1 ? p.name : undefined, options: p.frames.map((f) => ({ id: f.id, label: f.name, hint: `${shotCount(f)} lần chụp` })) }))
  const backdropGroups: OptionGroup[] = [
    { options: [{ id: NO_BACKDROP, label: 'Phòng thật' }] },
    ...(colorOnly ? [] : packs).filter((p) => p.backdrops.length).map((p) => ({ label: p.name, options: p.backdrops.map((b) => ({ id: b.id, label: b.name })) })),
  ]
  const seasonOf = (find: (p: SeasonPack) => boolean) => packs.find(find)?.season
  const cameraError = camera.status === 'error' && camera.error ? describeCameraError(camera.error, env) : null
  const lit = screenLight && count !== null

  return (
    <main className={`flex min-h-dvh flex-col lg:grid lg:h-dvh lg:grid-cols-[20rem_1fr_9rem] ${lit ? 'bg-screen-light' : ''}`}>
      <aside className="relative order-3 flex flex-col gap-5 border-line p-4 lg:order-none lg:min-h-0 lg:overflow-y-auto lg:border-r">
        <h1 className="font-display text-2xl">Photobooth</h1>
        <section aria-labelledby="frame-label" className="flex flex-col gap-2">
          <h2 id="frame-label" className="font-semibold">Khung</h2>
          <OptionList
            label="Khung"
            groups={frameGroups}
            value={settings.frameId}
            onChange={(id) => {
              const f = frames.find((x) => x.id === id)
              if (f) dispatch({ type: 'select-frame', frame: f, season: seasonOf((p) => p.frames.includes(f)) })
            }}
          />
        </section>
        <section aria-labelledby="backdrop-label" className="flex flex-col gap-2">
          <h2 id="backdrop-label" className="font-semibold">Phông</h2>
          <OptionList
            label="Phông"
            groups={backdropGroups}
            value={settings.backdropId}
            onChange={(id) => {
              const b = backdrops.find((x) => x.id === id) ?? null
              dispatch({ type: 'select-backdrop', backdrop: b, season: b ? seasonOf((p) => p.backdrops.includes(b)) : undefined })
            }}
          />
          {hasBackdrop && !segmenter && <p role="status" className="text-sm text-muted">Đang chuẩn bị phông...</p>}
          {segmenterFailed && <p role="status" className="text-sm text-muted">Chưa tải được phông, đang dùng Phòng thật.</p>}
        </section>
        <section aria-labelledby="color-label" className="flex flex-col gap-2">
          <h2 id="color-label" className="font-semibold">Màu ảnh</h2>
          <OptionList
            label="Màu ảnh"
            groups={[{ options: colorPresets.map((p) => ({ id: p.id, label: p.name })) }]}
            value={settings.presetId}
            onChange={(id) => dispatch({ type: 'select-preset', presetId: colorPresets.find((p) => p.id === id)!.id })}
          />
          {colorOnly && <p className="text-sm text-muted">Máy này chỉ hỗ trợ chỉnh màu, chưa có làm mịn da và phông ảo.</p>}
          {!colorOnly && <label className="flex items-center gap-3 text-sm">
            Mịn da
            <input type="range" min={0} max={100} value={settings.smoothing} onChange={(e) => dispatch({ type: 'set-smoothing', smoothing: +e.target.value })} className="min-w-0 flex-1 accent-accent" />
            <span className="w-7 text-right tabular-nums">{settings.smoothing}</span>
          </label>}
          {smoothingDeferred && !colorOnly && <p role="status" className="text-sm text-muted">Làm mịn sau khi chụp</p>}
        </section>
        <section className="flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={settings.mirror} onChange={(e) => dispatch({ type: 'set-mirror', mirror: e.target.checked })} className="size-4 accent-accent" />
            Lật gương
          </label>
          <SnowToggle enabled={settings.snowEnabled} onChange={(enabled) => dispatch({ type: 'set-snow', enabled })} />
          <CameraPicker devices={camera.devices} deviceId={camera.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null} onChange={(id) => void camera.switchDevice(id)} />
          <div className="mt-1">
            <p className="mb-1 text-muted">Hoặc dùng ảnh có sẵn</p>
            <PhotoUpload onPhotos={(photos) => void addPhotos(photos)} />
          </div>
        </section>
      </aside>

      <section className="order-1 flex min-h-0 min-w-0 flex-col gap-3 p-3 lg:order-none lg:p-4">
        <div className="preview-box grid min-h-0 flex-1 place-items-center">
          <div
            ref={stageRef}
            style={{ '--aspect': aspect } as CSSProperties}
            className={`preview-frame relative overflow-hidden rounded-md bg-text ${lit ? 'ring-[length:clamp(8px,2vmin,20px)] ring-screen-light' : ''}`}
          >
            <video ref={videoRef} autoPlay muted playsInline className="pointer-events-none absolute size-px opacity-0" />
            <canvas ref={overlayRef} width={size.width} height={size.height} className="pointer-events-none absolute inset-0 h-full w-full" />
            <SeasonDecor place="preview" />
            <SeasonDecor place="shutter" burst={flashKey} />
            <CountdownOverlay count={count} />
            {flashKey > 0 && <div key={flashKey} className="flash pointer-events-none absolute inset-0 bg-screen-light" />}
            {camera.status === 'starting' && <p role="status" className="absolute inset-0 grid place-items-center text-accent-text">Đang bật camera...</p>}
            {cameraError && (
              <div role="alert" className="absolute inset-0 grid place-items-center bg-surface p-6 text-center">
                <div className="max-w-sm">
                  <p>{cameraError.message}</p>
                  {cameraError.action === 'retry' && (
                    <button type="button" onClick={() => void camera.start()} className="mt-3 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Thử lại</button>
                  )}
                  {cameraError.action === 'open-in-browser' && env.escapeUrl && (
                    <a href={env.escapeUrl} className="mt-3 inline-block rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Mở bằng trình duyệt</a>
                  )}
                  <p className="mt-3 text-sm text-muted">Bạn vẫn có thể chọn ảnh có sẵn ở bảng bên cạnh.</p>
                </div>
              </div>
            )}
            {tipOpen && <TipCard virtualBackdrop={hasBackdrop} onClose={() => setTipSeen(true)} />}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <div role="radiogroup" aria-label="Đếm ngược" className="flex items-center gap-1.5 text-sm">
            {COUNTDOWNS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={settings.countdownSeconds === s}
                onClick={() => dispatch({ type: 'set-countdown', seconds: s })}
                className={`h-9 min-w-11 rounded-md border px-2 ${settings.countdownSeconds === s ? 'border-accent bg-accent text-accent-text' : 'border-line bg-surface'}`}
              >
                {s} giây
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!canShoot}
            onClick={startCountdown}
            className="flex items-center gap-3 rounded-full bg-accent py-2 pl-2 pr-6 text-lg font-semibold text-accent-text hover:brightness-110 disabled:opacity-50"
          >
            <span aria-hidden="true" className="size-11 rounded-full border-4 border-accent-text" />
            Chụp <kbd className="hint-fine rounded border border-accent-text px-1.5 text-xs font-normal">Space</kbd>
          </button>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={screenLight} onChange={(e) => setScreenLight(e.target.checked)} className="size-4 accent-accent" />
            Đèn màn hình
          </label>
        </div>
      </section>

      <div className="order-2 border-line lg:order-none lg:min-h-0 lg:overflow-y-auto lg:border-l">
        {frame && <ShotStrip frame={frame} shots={shots} activeIndex={activeShotIndex} onSelect={retake} />}
      </div>
    </main>
  )
}
