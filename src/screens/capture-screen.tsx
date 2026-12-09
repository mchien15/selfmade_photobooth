import { useEffect, useMemo, useRef, useState, type ActionDispatch, type CSSProperties } from 'react'
import { detectBrowserEnvironment } from '../camera/browser-environment'
import { describeCameraError } from '../camera/camera-errors'
import { CameraPicker } from '../camera/camera-picker'
import { PhotoUpload } from '../camera/photo-upload'
import { useCamera } from '../camera/use-camera'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { type CapturedShot, type PersonMask, type PresetId, type PersonSegmenter, type SeasonPack, type Size } from '../contracts'
import { paperColor, slotAspect } from '../frames/frames'
import { coverCrop } from '../lib/crop'
import { createPipeline } from '../pipeline/create-pipeline'
import { colorPresets } from '../pipeline/presets'
import { startPreviewLoop } from '../pipeline/preview-loop'
import { createParticleField, particleSpecsFor } from '../particles/particle-field'
import { createPersonSegmenter } from '../segmentation/person-segmenter'
import { SeasonDecor } from '../season/season-decor'
import { SnowToggle } from '../season/snow-toggle'
import { captureStepNumber, freeSlots, retakeTarget, type CaptureAction, type CaptureSessionState } from '../session/capture-session'
import { useShortcuts } from '../session/use-shortcuts'
import { CountdownOverlay } from '../ui/countdown-overlay'
import { OptionList } from '../ui/option-list'
import { ShotStrip } from '../ui/shot-strip'
import { StripProgress } from '../ui/strip-progress'
import { backdropOptions, frameOptions, presetOptions } from '../ui/thumbnails'
import { TipCard } from '../ui/tip-card'
import { useWideScreen } from '../ui/use-wide-screen'

const PREVIEW_WIDTH = 720
const COUNTDOWNS = [3, 5, 10] as const
const STEPS = ['Khung', 'Chụp', 'Chỉnh', 'Lưu']
const TABS = [
  { id: 'frame', label: 'Khung', title: 'Chọn khung', unit: 'khung' },
  { id: 'backdrop', label: 'Phông', title: 'Chọn phông', unit: 'phông' },
  { id: 'color', label: 'Màu ảnh', title: 'Chọn màu ảnh', unit: 'màu' },
] as const
type TabId = (typeof TABS)[number]['id']

// Cards: three columns beside the camera on laptops, one scrolling row on phones.
const CARDS = 'grid grid-cols-3 gap-2.5 max-lg:flex max-lg:gap-3 max-lg:overflow-x-auto max-lg:p-1.5 max-lg:[&>label]:w-28 max-lg:[&>label]:shrink-0'
const PILL = 'relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-bg px-4 text-sm has-checked:bg-accent has-checked:text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text'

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
  const { settings, shots, activeShotIndex, pending } = session
  const env = useMemo(() => detectBrowserEnvironment(), [])
  const camera = useCamera()
  const [count, setCount] = useState<number | null>(null)
  const [flashKey, setFlashKey] = useState(0)
  const [screenLight, setScreenLight] = useStoredFlag('screenLight', false)
  const [tipSeen, setTipSeen] = useStoredFlag('reactionsTipSeen', false)
  const [segmenter, setSegmenter] = useState<PersonSegmenter | null>(null)
  const [segmenterFailed, setSegmenterFailed] = useState(false)
  const [smoothingDeferred, setSmoothingDeferred] = useState(false)
  const [tab, setTab] = useState<TabId>('frame')
  const [date] = useState(() => new Date())
  const wide = useWideScreen()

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
  const keepRef = useRef<HTMLButtonElement>(null)
  const pipeline = useMemo(() => createPipeline(), [])
  // 'basic' = no WebGL2: color presets only, no smoothing, no virtual backdrop.
  const colorOnly = pipeline.mode === 'basic'
  const particles = useMemo(
    () => createParticleField(particleSpecsFor(backdrop, settings.snowEnabled, hasBackdrop && !!segmenter)),
    [backdrop, settings.snowEnabled, hasBackdrop, segmenter],
  )
  // The preview loop reads the latest values from here, so it does not restart on every change.
  const frozen = pending === null ? null : shots[pending]
  const live = useRef({ settings, aspect, particles, hasBackdrop, frozen })
  live.current = { settings, aspect, particles, hasBackdrop, frozen }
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
        const { settings: s, aspect: a, hasBackdrop: withBackdrop, frozen: shot } = live.current
        // After a shot the loop keeps drawing that photo through the same pipeline, so the frozen view is what the strip gets.
        if (shot) {
          const size = { width: shot.image.width, height: shot.image.height }
          return {
            source: shot.image, sourceSize: size, crop: coverCrop(size, a), mirror: shot.mirror, presetId: s.presetId, smoothing: s.smoothing,
            personMask: shot.mask, backdrop: backdropCanvasRef.current, glow: s.glow,
          }
        }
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
      shot: { shotIndex: activeShotIndex, image, mirror: settings.mirror, mask: hasBackdrop ? maskRef.current : null, particles: particles.snapshot(), slotAspect: aspect },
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

  const idle = camera.status === 'live' && count === null && !tipOpen
  // On phones the decision screen is just the photo, the strip and two buttons.
  const hideWhenPending = pending === null ? '' : 'max-lg:hidden'
  const canShoot = idle && pending === null
  const startCountdown = () => canShoot && setCount(settings.countdownSeconds)
  const retake = (index: number) => {
    if (!idle) return
    dispatch({ type: 'retake', index })
    setCount(settings.countdownSeconds)
  }
  // Chụp tiếp: keep the photo and start the next countdown, if a slot is left. Xong (no slot left) opens review.
  const keep = () => {
    if (pending === null) return
    dispatch({ type: 'keep' })
    if (shots.includes(null)) setCount(settings.countdownSeconds)
  }
  useEffect(() => {
    if (pending === null) return
    keepRef.current?.focus({ preventScroll: true })
    stageRef.current?.scrollIntoView({ block: 'nearest' }) // the photo and the two buttons are on screen together
  }, [pending])
  useShortcuts({
    onShoot: pending === null ? startCountdown : keep,
    onKeep: keep,
    onCancel: () => {
      if (count === null) return
      setCount(null)
      dispatch({ type: 'cancel-retake' })
    },
    onRetake: () => {
      const target = retakeTarget(session)
      if (target !== null) retake(target)
    },
  })

  async function addPhotos(photos: ImageBitmap[]) {
    // All slots filled means a retake: one photo replaces the selected slot.
    const free = shots.includes(null) ? shots.filter((s) => !s).length : 1
    photos.slice(free).forEach((p) => p.close())
    const slots = freeSlots(session)
    const shotsFromPhotos: CapturedShot[] = photos.slice(0, free).map((image, i) => ({
      shotIndex: i,
      slotAspect: frame ? slotAspect(frame, slots[i]) : undefined,
      image,
      mirror: false,
      mask: hasBackdrop ? (segmenterRef.current?.segment(image, performance.now()) ?? null) : null,
      particles: particles.snapshot(),
    }))
    dispatch({ type: 'add-photos', shots: shotsFromPhotos })
  }

  const seasonOf = (find: (p: SeasonPack) => boolean) => packs.find(find)?.season
  const cameraError = camera.status === 'error' && camera.error ? describeCameraError(camera.error, env) : null
  const lit = screenLight && count !== null
  const step = captureStepNumber(shots, count !== null)
  const activeTab = TABS.find((t) => t.id === tab)!
  const counts = { frame: frames.length, backdrop: colorOnly ? 1 : backdrops.length + 1, color: colorPresets.length }
  const isNoel = !!frame && packs.find((p) => p.frames.includes(frame))?.season === 'noel'

  return (
    <main className={`flex min-h-dvh flex-col lg:h-dvh ${lit ? 'bg-screen-light' : ''}`}>
      <header className="flex h-14 shrink-0 items-center gap-3 px-4 lg:h-16 lg:gap-6 lg:px-8">
        <h1 className="text-xl font-bold tracking-tight lg:text-2xl">Photobooth</h1>
        <ol aria-label="Các bước" className="flex gap-1 rounded-full bg-surface p-1 text-[11px] lg:text-sm">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={step === i + 1 ? 'step' : undefined} className={`whitespace-nowrap rounded-full px-2 py-1 lg:px-4 lg:py-1.5 ${step === i + 1 ? 'bg-accent text-accent-text' : 'text-muted'}`}>
              {i + 1} {name}
            </li>
          ))}
        </ol>
      </header>

      <div className={`grid min-h-0 flex-1 gap-4 px-4 pb-4 lg:grid-cols-[62fr_38fr] lg:gap-8 lg:px-8 lg:pb-6 ${pending === null ? '' : 'max-lg:content-start'}`}>
        <section aria-label="Máy ảnh" className="flex min-h-0 min-w-0 flex-col gap-3 lg:flex-row lg:gap-5 lg:rounded-[32px] lg:bg-surface lg:p-5">
          {wide && frame && (
            <div className="flex w-[150px] shrink-0 flex-col">
              <StripProgress frame={frame} shots={shots} settings={settings} backdrop={backdrop} date={date} activeIndex={activeShotIndex} onSelect={retake} />
            </div>
          )}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            <div className="relative flex flex-col lg:min-h-0 lg:flex-1">
              <div
                style={{ backgroundColor: frame ? paperColor(frame, settings.colorwayId) : '#ffffff' }}
                className="preview-box grid place-items-center rounded-[20px] p-3 [--preview-max:32dvh] lg:min-h-0 lg:flex-1 lg:p-5"
              >
                <div
                  ref={stageRef}
                  style={{ '--aspect': aspect } as CSSProperties}
                  className={`preview-frame relative overflow-hidden rounded-xl bg-text ${lit ? 'ring-[length:clamp(8px,2vmin,20px)] ring-screen-light' : ''}`}
                >
                  <video ref={videoRef} autoPlay muted playsInline className="pointer-events-none absolute size-px opacity-0" />
                  <canvas ref={overlayRef} width={size.width} height={size.height} className="pointer-events-none absolute inset-0 h-full w-full" />
                  <SeasonDecor place="preview" />
                  <SeasonDecor place="shutter" burst={flashKey} />
                  <CountdownOverlay count={count} />
                  {flashKey > 0 && <div key={flashKey} className="flash pointer-events-none absolute inset-0 bg-screen-light" />}
                  {camera.status === 'starting' && <p role="status" className="absolute inset-0 grid place-items-center text-accent-text">Bấm Cho phép để bật camera</p>}
                  {cameraError && (
                    <div role="alert" className="absolute inset-0 grid place-items-center overflow-y-auto bg-surface p-4 text-center">
                      <div className="max-w-sm">
                        <p>{cameraError.message}</p>
                        {cameraError.action === 'retry' && (
                          <button type="button" onClick={() => void camera.start()} className="mt-3 rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Thử lại</button>
                        )}
                        {cameraError.action === 'open-in-browser' && env.escapeUrl && (
                          <a href={env.escapeUrl} className="mt-3 inline-block rounded-full bg-accent px-5 py-2 text-sm text-accent-text">Mở bằng trình duyệt</a>
                        )}
                        <p className="mt-3 text-sm text-muted">Hoặc chọn ảnh từ máy.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <p className="absolute left-3 top-3 rounded-full bg-accent px-3.5 py-1.5 text-sm font-semibold text-accent-text tabular-nums lg:left-5 lg:top-5 lg:text-base">
                Ảnh {Math.min(activeShotIndex + 1, shots.length)}/{shots.length}
              </p>
              <div role="radiogroup" aria-label="Đếm ngược" className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-bg p-1 text-sm lg:right-5 lg:top-5">
                <span className="px-2 font-semibold max-sm:hidden">Hẹn giờ</span>
                {COUNTDOWNS.map((n) => (
                  <label key={n} className="relative cursor-pointer rounded-full px-2.5 py-1 tabular-nums has-checked:bg-accent has-checked:text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-text">
                    <input type="radio" name="countdown" aria-label={`${n} giây`} checked={settings.countdownSeconds === n} onChange={() => dispatch({ type: 'set-countdown', seconds: n })} className="input-cover" />
                    {n}s
                  </label>
                ))}
              </div>
              {tipOpen && <TipCard os={env.os === 'ios' ? 'ios' : 'macos'} virtualBackdrop={hasBackdrop} onClose={() => setTipSeen(true)} />}
            </div>

            {!wide && frame && <ShotStrip frame={frame} shots={shots} activeIndex={activeShotIndex} onSelect={retake} />}

            <div className={`flex items-center gap-2 overflow-x-auto lg:flex-wrap lg:justify-center lg:overflow-visible ${hideWhenPending}`}>
              <label className={PILL}>
                <input type="checkbox" checked={settings.mirror} onChange={(e) => dispatch({ type: 'set-mirror', mirror: e.target.checked })} className="input-cover" />
                Lật gương
              </label>
              <label className={PILL}>
                <input type="checkbox" checked={screenLight} onChange={(e) => setScreenLight(e.target.checked)} className="input-cover" />
                Đèn màn hình
              </label>
              <SnowToggle enabled={settings.snowEnabled} onChange={(enabled) => dispatch({ type: 'set-snow', enabled })} />
              <CameraPicker devices={camera.devices} deviceId={camera.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null} onChange={(id) => void camera.switchDevice(id)} />
              <PhotoUpload onPhotos={(photos) => void addPhotos(photos)} />
            </div>
          </div>
        </section>

        <aside className="flex min-h-0 min-w-0 flex-col gap-3 lg:gap-4 short:gap-2.5">
          <div className="flex items-baseline gap-3 max-lg:sr-only">
            <h2 className="text-3xl font-semibold tracking-tight short:text-2xl">{activeTab.title}</h2>
            <p className="text-sm text-muted">{counts[tab]} {activeTab.unit}</p>
          </div>
          <div role="radiogroup" aria-label="Nhóm lựa chọn" className={`flex gap-1.5 ${hideWhenPending}`}>
            {TABS.map((t) => (
              <label key={t.id} className="relative cursor-pointer rounded-xl bg-surface px-4 py-2.5 short:py-2 has-checked:bg-accent has-checked:text-accent-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
                <input type="radio" name="picker-tab" checked={tab === t.id} onChange={() => setTab(t.id)} className="input-cover" />
                {t.label}
              </label>
            ))}
          </div>
          <div className={`flex min-h-0 flex-col gap-3 lg:flex-1 lg:overflow-y-auto lg:p-1.5 ${hideWhenPending}`}>
            {tab === 'frame' && (
              <OptionList
                label="Khung"
                options={frameOptions(frames)}
                className={CARDS}
                value={settings.frameId}
                onChange={(id) => {
                  const f = frames.find((x) => x.id === id)
                  if (f) dispatch({ type: 'select-frame', frame: f, season: seasonOf((p) => p.frames.includes(f)) })
                }}
              />
            )}
            {tab === 'backdrop' && (
              <>
                <OptionList
                  label="Phông"
                  options={backdropOptions(colorOnly ? [] : backdrops)}
                  className={CARDS}
                  value={settings.backdropId}
                  onChange={(id) => {
                    const b = backdrops.find((x) => x.id === id) ?? null
                    dispatch({ type: 'select-backdrop', backdrop: b, season: b ? seasonOf((p) => p.backdrops.includes(b)) : undefined })
                  }}
                />
                {hasBackdrop && !segmenter && <p role="status" className="text-sm text-muted">Đang chuẩn bị phông...</p>}
                {segmenterFailed && <p role="status" className="text-sm text-muted">Chưa tải được phông, đang dùng Phòng thật.</p>}
              </>
            )}
            {tab === 'color' && (
              <>
                <OptionList label="Màu ảnh" options={presetOptions()} className={CARDS} value={settings.presetId} onChange={(id) => dispatch({ type: 'select-preset', presetId: id as PresetId })} />
                {colorOnly && <p className="text-sm text-muted">Máy này chỉ chỉnh được màu ảnh.</p>}
                {!colorOnly && (
                  <label className="flex items-center gap-3 text-sm">
                    Mịn da
                    <input type="range" min={0} max={100} value={settings.smoothing} onChange={(e) => dispatch({ type: 'set-smoothing', smoothing: +e.target.value })} className="min-w-0 flex-1 accent-accent" />
                    <span className="w-7 text-right tabular-nums">{settings.smoothing}</span>
                  </label>
                )}
                {smoothingDeferred && !colorOnly && <p role="status" className="text-sm text-muted">Làm mịn sau khi chụp</p>}
                {isNoel && (
                  <button type="button" aria-pressed={settings.glow} onClick={() => dispatch({ type: 'set-glow', glow: !settings.glow })} className={`h-10 self-start rounded-full px-4 text-sm ${settings.glow ? 'bg-accent text-accent-text' : 'bg-surface'}`}>
                    Đèn lung linh
                  </button>
                )}
              </>
            )}
          </div>
          {pending === null ? (
            <div className="flex shrink-0 items-center gap-4 max-lg:justify-center max-lg:sticky max-lg:bottom-0 max-lg:bg-bg max-lg:py-3">
              <button
                type="button"
                disabled={!canShoot}
                onClick={startCountdown}
                className="grid size-20 shrink-0 place-items-center rounded-full border-2 border-text p-1.5 transition-transform active:scale-95 disabled:opacity-40 lg:size-28 short:size-[4.5rem]"
              >
                <span className="grid size-full place-items-center rounded-full bg-accent text-lg font-semibold text-accent-text">Chụp</span>
              </button>
              <kbd className="hint-fine rounded-lg bg-surface px-3 py-1.5 text-sm font-medium">Space</kbd>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-3 max-lg:sticky max-lg:bottom-0 max-lg:grid max-lg:grid-cols-2 max-lg:bg-bg max-lg:pt-1 max-lg:pb-3">
              <button type="button" disabled={!idle} onClick={() => retake(pending)} className="h-14 rounded-full border border-line bg-surface px-6 text-lg font-semibold disabled:opacity-40 lg:h-16 lg:px-8 short:h-12">
                Chụp lại
              </button>
              <button ref={keepRef} type="button" disabled={!idle} onClick={keep} className="h-14 rounded-full bg-accent px-6 text-lg font-semibold text-accent-text disabled:opacity-40 lg:h-16 lg:px-8 short:h-12">
                {shots.includes(null) ? 'Chụp tiếp' : 'Xong'}
              </button>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
