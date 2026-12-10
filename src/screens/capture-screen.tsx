import { useEffect, useMemo, useRef, useState, type ActionDispatch, type CSSProperties } from 'react'
import { detectBrowserEnvironment } from '../camera/browser-environment'
import { describeCameraError } from '../camera/camera-errors'
import { CameraPicker } from '../camera/camera-picker'
import { PhotoUpload } from '../camera/photo-upload'
import { shootWithFlash, waitForExposure } from '../camera/flash-shot'
import { decideLightHint, frameBrightness, holdHint, lightHintText, measureLight, type HoldState, type LightHint } from '../camera/light-check'
import { useCamera } from '../camera/use-camera'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { type CapturedShot, type PersonMask, type PresetId, type PersonSegmenter, type SeasonPack, type Size } from '../contracts'
import { paperColor, slotAspect } from '../frames/frames'
import { coverCrop, zoomCoverCrop, zoomLevels, zoomRegion } from '../lib/crop'
import { createPipeline } from '../pipeline/create-pipeline'
import { colorPresets } from '../pipeline/presets'
import { startPreviewLoop } from '../pipeline/preview-loop'
import { createParticleField, particleSpecsFor } from '../particles/particle-field'
import { maskMatchesFrame, prefetchSegmentation } from '../segmentation/longpipe-models'
import { stillMask } from '../segmentation/still-mask'
import { hasPerson } from '../segmentation/mask-cleanup'
import { createPersonSegmenter } from '../segmentation/person-segmenter'
import { CornerDecor } from '../season/corner-decor'
import { ShutterSparkle } from '../season/shutter-sparkle'
import { SnowToggle } from '../season/snow-toggle'
import { currentTheme } from '../season/theme'
import { freeSlots, retakeTarget, type CaptureAction, type CaptureSessionState } from '../session/capture-session'
import { useShortcuts } from '../session/use-shortcuts'
import { AppHeader } from '../ui/app-header'
import { CountdownOverlay } from '../ui/countdown-overlay'
import { OptionList } from '../ui/option-list'
import { ShotStrip, Thumb } from '../ui/shot-strip'
import { SIDE_PANEL, STAGE_GRID, STAGE_PANEL } from '../ui/stage-layout'
import { StripProgress } from '../ui/strip-progress'
import { backdropOptions, frameOptions, presetOptions } from '../ui/thumbnails'
import { useScrollEdges } from '../ui/scroll-edges'
import { TipCard } from '../ui/tip-card'
import { useWideScreen } from '../ui/use-wide-screen'
import { ZoomPills } from '../ui/zoom-pills'

/** Warm near-white of the screen flash. */
const FLASH_LIGHT = '#fff6ee'
const PREVIEW_WIDTH = 720
/** Longest wait for the best-quality mask of a still. */
const STILL_MASK_WAIT_MS = 2500
const UPLOAD_MASK_WAIT_MS = 12_000
/** Longest wait for the segmenter itself to load when a photo comes in before it is ready. */
const SEGMENTER_WAIT_MS = 10_000
const after = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms))
const COUNTDOWNS = [3, 5, 10] as const
const TABS = [
  { id: 'frame', label: 'Khung', title: 'Chọn khung', unit: 'khung' },
  { id: 'backdrop', label: 'Phông', title: 'Chọn phông', unit: 'phông' },
  { id: 'color', label: 'Màu ảnh', title: 'Chọn màu ảnh', unit: 'màu' },
] as const
type TabId = (typeof TABS)[number]['id']

// Cards: three columns beside the camera on laptops, one scrolling row on phones.
const CARDS = 'grid grid-cols-3 gap-2.5 max-lg:flex max-lg:gap-3 max-lg:overflow-x-auto max-lg:p-1.5 max-lg:[&>label]:w-28 max-lg:[&>label]:shrink-0'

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
  // True from the end of the countdown until the shot is stored: no new countdown may start in that gap.
  const [taking, setTaking] = useState(false)
  const [flashKey, setFlashKey] = useState(0)
  const [noPicture, setNoPicture] = useState(false)
  const [screenLight, setScreenLight] = useStoredFlag('flash', true)
  const [flashTipSeen, setFlashTipSeen] = useStoredFlag('flashTipSeen', false)
  const [flashOn, setFlashOn] = useState(false)
  const [zoomChoice, setZoomChoice] = useState(1)
  const [videoSize, setVideoSize] = useState<Size | null>(null)
  const [lightHint, setLightHint] = useState<LightHint | null>(null)
  const [tipSeen, setTipSeen] = useStoredFlag('reactionsTipSeen', false)
  const [segmenter, setSegmenter] = useState<PersonSegmenter | null>(null)
  const [segmenterFailed, setSegmenterFailed] = useState(false)
  const [separating, setSeparating] = useState(false) // uploaded photos are being cut out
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
  const chipRow = useRef<HTMLDivElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const pipeline = useMemo(() => createPipeline(), [])
  // 'basic' = no WebGL2: color presets only, no smoothing, no virtual backdrop.
  const colorOnly = pipeline.mode === 'basic'
  const cutoutReady = hasBackdrop && !!segmenter // a boolean, so the warm-up finishing with no backdrop does not rebuild the snow
  const particles = useMemo(
    () => createParticleField(particleSpecsFor(backdrop, settings.snowEnabled, cutoutReady)),
    [backdrop, settings.snowEnabled, cutoutReady],
  )
  // The preview loop reads the latest values from here, so it does not restart on every change.
  const frozen = pending === null ? null : shots[pending]
  const levels = useMemo(() => (videoSize ? zoomLevels(videoSize) : [1]), [videoSize])
  const zoom = levels.includes(zoomChoice) ? zoomChoice : 1
  const live = useRef({ settings, aspect, particles, hasBackdrop, frozen, zoom })
  live.current = { settings, aspect, particles, hasBackdrop, frozen, zoom }
  streamRef.current = camera.stream

  useScrollEdges(chipRow) // the chip row fades at its right edge until scrolled to the end
  useScrollEdges(optionsRef)

  // Camera is asked for only here, after the start screen's button was pressed.
  useEffect(() => {
    void camera.start()
    return () => streamRef.current?.getTracks().forEach((t) => t.stop())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, [])

  useEffect(() => {
    const video = videoRef.current!
    video.srcObject = camera.stream
    // videoWidth/videoHeight, not getSettings(): iOS turns a 4:3 request into a portrait frame.
    const read = () => video.videoWidth && setVideoSize((old) => (old?.width === video.videoWidth && old.height === video.videoHeight ? old : { width: video.videoWidth, height: video.videoHeight }))
    video.addEventListener('loadedmetadata', read)
    video.addEventListener('resize', read)
    return () => {
      video.removeEventListener('loadedmetadata', read)
      video.removeEventListener('resize', read)
    }
  }, [camera.stream])

  // Light check: about 4 samples a second while nothing else is going on.
  const lightCheckOn = camera.status === 'live' && count === null && !taking && pending === null
  useEffect(() => {
    if (!lightCheckOn) return
    const video = videoRef.current!
    let hold: HoldState | undefined
    const timer = setInterval(() => {
      if (!video.videoWidth) return
      const { hasBackdrop: withBackdrop, zoom: z } = live.current
      const stats = measureLight(video, zoomRegion({ width: video.videoWidth, height: video.videoHeight }, z), withBackdrop ? maskRef.current : null)
      if (!stats) return
      hold = holdHint(hold, decideLightHint(stats), performance.now())
      setLightHint(hold.shown)
    }, 250)
    return () => {
      clearInterval(timer)
      setLightHint(null)
    }
  }, [lightCheckOn])

  useEffect(() => {
    const stage = stageRef.current!
    pipeline.canvas.className = 'absolute inset-0 h-full w-full'
    stage.prepend(pipeline.canvas)
    return () => {
      pipeline.canvas.remove()
      pipeline.dispose()
    }
  }, [pipeline])

  // Load the segmentation model when a virtual backdrop is chosen, or ahead of time once the camera is live,
  // so the first backdrop does not freeze the page while wasm and GL programs compile.
  // iPhone-sized touch screens skip the early load: the extra memory is not worth risking a Safari crash.
  // It waits out a countdown: the compile blocks the page for a moment and would stall the timer.
  const warmUpFailedRef = useRef(false)
  const warmUp = camera.status === 'live' && count === null && !taking && !colorOnly && !warmUpFailedRef.current && !(navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 500)
  const warmedRef = useRef(false)
  useEffect(() => {
    if (!(hasBackdrop || warmUp) || segmenter || segmenterFailed) return
    let cancelled = false
    createPersonSegmenter().then(
      // Never close here: the instance is shared, a later effect run may hold the same one.
      (s) => {
        if (cancelled) return
        if (!warmedRef.current) {
          warmedRef.current = true
          // MediaPipe compiles its GL programs on the first run. Longpipe has nothing to warm, and a blank frame would leave an empty mask behind.
          if (s.backend === 'mediapipe') s.segment(document.createElement('canvas'), performance.now()) // throwaway run on a blank 300x150 canvas
        }
        segmenterRef.current = s
        setSegmenter(s)
      },
      () => {
        if (cancelled) return
        warmUpFailedRef.current = true // no state: the next render reads it, so a failed warm-up is not retried
        if (!hasBackdrop) return
        setSegmenterFailed(true)
        dispatch({ type: 'select-backdrop', backdrop: null })
      },
    )
    return () => {
      cancelled = true
    }
  }, [hasBackdrop, warmUp, segmenter, segmenterFailed, dispatch])
  useEffect(() => {
    const video = videoRef.current
    if (hasBackdrop && segmenter && video?.videoWidth) segmenter.prepareStill?.({ width: video.videoWidth, height: video.videoHeight }) // the 13 MB still model loads now, not at the shutter
  }, [hasBackdrop, segmenter, camera.status])
  useEffect(() => {
    if (camera.status === 'live') void prefetchSegmentation() // warm the caches only; the session starts when a backdrop is chosen
  }, [camera.status])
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
        const { settings: s, aspect: a, hasBackdrop: withBackdrop, frozen: shot, zoom: z } = live.current
        // After a shot the loop keeps drawing that photo through the same pipeline, so the frozen view is what the strip gets.
        if (shot) {
          const size = { width: shot.image.width, height: shot.image.height }
          return {
            source: shot.image, sourceSize: size, crop: coverCrop(size, a), mirror: shot.mirror, presetId: s.presetId, smoothing: s.smoothing,
            personMask: shot.mask, backdrop: backdropCanvasRef.current, glow: s.glow,
          }
        }
        const sourceSize = video.videoWidth ? { width: video.videoWidth, height: video.videoHeight } : { width: 1280, height: 720 }
        // One zoom region feeds the preview crop, the segmenter and the saved shot.
        const region = zoomRegion(sourceSize, z)
        if (withBackdrop && segmenterRef.current && video.readyState >= 2) {
          const fresh = segmenterRef.current.segment(video, performance.now(), region)
          // Keep the last mask through a missed frame, but never one of the other orientation (the phone was turned).
          maskRef.current = fresh ?? (maskRef.current && maskMatchesFrame(maskRef.current, region) ? maskRef.current : null)
        } else if (!withBackdrop) maskRef.current = null
        return {
          source: video,
          sourceSize,
          crop: zoomCoverCrop(sourceSize, a, z),
          mirror: s.mirror,
          presetId: s.presetId,
          smoothing: s.smoothing,
          personMask: maskRef.current,
          maskRegion: region,
          backdrop: backdropCanvasRef.current,
          glow: s.glow,
        }
      },
    })
  }, [pipeline, particles, size])

  /** The still's own mask. A camera shot waits briefly; an upload has no shutter to protect, so it waits for the big model's first download. */
  async function stillMaskOf(image: ImageBitmap, budgetMs: number): Promise<PersonMask | null> {
    // The segmenter may still be loading (a camera-less visitor uploads right after picking a backdrop): wait for it, within reason.
    const segmenter = segmenterRef.current ?? (await Promise.race([createPersonSegmenter().catch(() => null), after(SEGMENTER_WAIT_MS)]))
    if (!segmenter) {
      setSegmenterFailed(true) // the "Chưa tải được phông ảo" status: the photo keeps its real background
      return null
    }
    const mask = await stillMask(segmenter, image, { budgetMs, preview: maskRef.current })
    if (!mask) setSegmenterFailed(true)
    return mask && hasPerson(mask) ? mask : null // nobody found: keep the real photo rather than a bare backdrop
  }

  async function takeShot() {
    const resumePreview = segmenterRef.current?.pause?.() // no preview inference during the flash wait, the grab and the still's own mask
    try {
      const video = videoRef.current!
      // The saved photo is the zoom region itself, so every later crop (strip, review, export) starts from what the preview showed.
      const grab = () => {
        // A dead track or a paused video still shows its last frame: that is not a photo of now.
        const trackLive = streamRef.current?.getVideoTracks()[0]?.readyState === 'live'
        if (!trackLive || video.paused || video.readyState < 2 || !video.videoWidth) return Promise.resolve(null)
        const r = zoomRegion({ width: video.videoWidth, height: video.videoHeight }, live.current.zoom)
        return createImageBitmap(video, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)).catch(() => null)
      }
      // The light stays on until the frame is grabbed; the old code switched it off in the same render as the grab.
      const image = screenLight
        ? await shootWithFlash({
            lightOn: () => {
              setFlashOn(true)
              // Two frames let the overlay paint; a hidden tab runs no frames, so do not wait longer than 100 ms.
              return new Promise((done) => {
                setTimeout(done, 100)
                requestAnimationFrame(() => requestAnimationFrame(() => done()))
              })
            },
            lightOff: () => setFlashOn(false),
            settle: () => waitForExposure(video, () => frameBrightness(video, zoomRegion({ width: video.videoWidth, height: video.videoHeight }, live.current.zoom)), performance.now()),
            grab,
          })
        : await grab()
      setNoPicture(!image)
      if (!image) return
      setFlashKey((k) => k + 1)
      // Segment the still itself: the last preview mask can be a few frames old.
      const mask = hasBackdrop ? await stillMaskOf(image, STILL_MASK_WAIT_MS) : null
      dispatch({
        type: 'capture',
        shot: { shotIndex: activeShotIndex, image, mirror: settings.mirror, mask, particles: particles.snapshot(), slotAspect: aspect },
      })
    } finally {
      resumePreview?.()
      setTaking(false)
    }
  }

  useEffect(() => {
    if (count === null) return
    if (count > 0) setNoPicture(false) // a new countdown drops the old message
    if (!flashTipSeen) setFlashTipSeen(true) // the idle tip has done its job once a countdown starts
    if (count === 0 && document.hidden) {
      // Nobody is looking: a photo taken now would surprise them later.
      setCount(null)
      dispatch({ type: 'cancel-retake' })
      return
    }
    if (count === 0) {
      setCount(null)
      setTaking(true)
      void takeShot()
      return
    }
    const timer = setTimeout(() => setCount(count - 1), 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- takeShot reads the latest render on purpose
  }, [count])

  const idle = camera.status === 'live' && count === null && !taking && !tipOpen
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
  function cancelCountdown() {
    if (count === null) return
    setCount(null)
    dispatch({ type: 'cancel-retake' })
  }
  // A phone has no Esc: during the countdown the shutter itself stops it.
  const stopping = !wide && count !== null
  useShortcuts({
    onShoot: pending === null ? startCountdown : keep,
    onKeep: keep,
    onCancel: cancelCountdown,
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
    setSeparating(hasBackdrop)
    const shotsFromPhotos: CapturedShot[] = await Promise.all(photos.slice(0, free).map(async (image, i) => ({
      shotIndex: i,
      slotAspect: frame ? slotAspect(frame, slots[i]) : undefined,
      image,
      mirror: false,
      mask: hasBackdrop ? await stillMaskOf(image, UPLOAD_MASK_WAIT_MS) : null,
      particles: particles.snapshot(),
    })))
    setSeparating(false)
    dispatch({ type: 'add-photos', shots: shotsFromPhotos })
  }

  const seasonOf = (find: (p: SeasonPack) => boolean) => packs.find(find)?.season
  const cameraError = camera.status === 'error' && camera.error ? describeCameraError(camera.error, env) : null
  const lit = screenLight && count !== null
  // One-time tip, shown while idle so it never sits over a countdown or the shot label and timer.
  const flashTipOpen = screenLight && !flashTipSeen && idle && pending === null
  // The tip sits over the picture: it goes away by itself.
  useEffect(() => {
    if (!flashTipOpen) return
    const timer = setTimeout(() => setFlashTipSeen(true), 8000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setFlashTipSeen is a fresh function each render
  }, [flashTipOpen])
  const lastShotIndex = shots.findLastIndex(Boolean)
  const activeTab = TABS.find((t) => t.id === tab)!
  const counts = { frame: frames.length, backdrop: colorOnly ? 1 : backdrops.length + 1, color: colorPresets.length }
  const theme = currentTheme()
  const isNoel = !!frame && packs.find((p) => p.frames.includes(frame))?.season === 'noel'

  return (
    // The screen light turns the whole page bright, so the field steps aside while it is on.
    <main data-theme={theme} className={`dock-space flex min-h-dvh flex-col lg:h-dvh ${lit ? 'bg-screen-light' : theme ? 'field' : ''}`}>
      <CornerDecor place="page" />
      <AppHeader step={1} />

      <div className={`${STAGE_GRID} ${pending === null ? '' : 'max-lg:content-center'}`}>
        <section aria-label="Máy ảnh" className={`${STAGE_PANEL} lg:flex-row lg:gap-5 ${lit ? 'stage-lit' : ''}`}>
          <CornerDecor place="stage" />
          {wide && frame && (
            <div className="flex w-[150px] shrink-0 flex-col">
              <StripProgress frame={frame} shots={shots} settings={settings} backdrop={backdrop} date={date} activeIndex={activeShotIndex} onSelect={retake} />
            </div>
          )}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            <div className="relative flex flex-col lg:min-h-0 lg:flex-1">
              <div
                style={{ backgroundColor: lit ? FLASH_LIGHT : frame ? paperColor(frame, settings.colorwayId) : '#ffffff' }}
                className={`preview-box grid place-items-center rounded-[20px] p-3 lg:min-h-0 lg:flex-1 lg:p-5 ${pending === null ? '[--preview-max:32dvh]' : '[--preview-max:50dvh]'}`}
              >
                <div
                  ref={stageRef}
                  style={{ '--aspect': aspect } as CSSProperties}
                  className={`preview-frame relative overflow-hidden rounded-xl bg-text `}
                >
                  <video ref={videoRef} autoPlay muted playsInline className="pointer-events-none absolute size-px opacity-0" />
                  <canvas ref={overlayRef} width={size.width} height={size.height} className="pointer-events-none absolute inset-0 h-full w-full" />
                  <ShutterSparkle burst={flashKey} />
                  <CountdownOverlay count={count} />
                  <ZoomPills levels={pending === null ? levels : []} value={zoom} onChange={setZoomChoice} />
                  {(flashTipOpen || (lightHint && count === null)) && (
                    <p role="status" className="absolute inset-x-2 top-12 z-10 mx-auto flex w-fit max-w-full items-center rounded-2xl bg-text/60 py-1.5 pl-3.5 text-sm text-bg">
                      <span>{flashTipOpen ? 'Tăng độ sáng màn hình để đèn flash rõ hơn' : lightHintText(lightHint!, screenLight)}</span>
                      {flashTipOpen && (
                        <button type="button" aria-label="Đóng mẹo" onClick={() => setFlashTipSeen(true)} className="grid size-11 shrink-0 place-items-center rounded-full text-lg leading-none">×</button>
                      )}
                      {!flashTipOpen && <span className="w-3.5" />}
                    </p>
                  )}
                  {noPicture && <p role="status" className="absolute inset-x-0 bottom-0 bg-surface p-3 text-center text-sm text-accent-text">Camera chưa có hình nên chưa chụp được. Tắt các app khác đang dùng camera rồi bấm Chụp lại.</p>}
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
                        <p className="mt-3 text-sm text-muted">Hoặc tải ảnh lên.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <p className="absolute left-3 top-3 rounded-full bg-bg px-3.5 py-1.5 text-sm font-semibold tabular-nums lg:left-5 lg:top-5 lg:text-base">
                Ảnh {Math.min(activeShotIndex + 1, shots.length)}/{shots.length}
              </p>
              <div role="radiogroup" aria-label="Đếm ngược" className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-bg p-1 text-sm lg:right-5 lg:top-5">
                <span className="px-2 font-semibold max-sm:hidden">Hẹn giờ</span>
                {COUNTDOWNS.map((n) => (
                  <label key={n} className="relative cursor-pointer rounded-full px-2.5 py-1 tabular-nums has-checked:bg-rose has-checked:ring-1 has-checked:ring-rose-ring has-focus-visible:outline-3 has-focus-visible:outline-text">
                    <input type="radio" name="countdown" aria-label={`${n} giây`} checked={settings.countdownSeconds === n} onChange={() => dispatch({ type: 'set-countdown', seconds: n })} className="input-cover" />
                    {n}s
                  </label>
                ))}
              </div>
              {tipOpen && <TipCard os={env.os === 'ios' ? 'ios' : 'macos'} virtualBackdrop={hasBackdrop} onClose={() => setTipSeen(true)} />}
            </div>

            {!wide && frame && <ShotStrip frame={frame} shots={shots} activeIndex={activeShotIndex} onSelect={retake} />}

            <div ref={chipRow} className={`chip-row -m-1 flex items-center gap-2 overflow-x-auto p-1 lg:flex-wrap lg:justify-center lg:overflow-visible ${hideWhenPending}`}>
              <label className="pill max-lg:hidden">
                <input type="checkbox" checked={settings.mirror} onChange={(e) => dispatch({ type: 'set-mirror', mirror: e.target.checked })} className="input-cover" />
                Lật ảnh
              </label>
              <label className="pill">
                <input type="checkbox" checked={screenLight} onChange={(e) => setScreenLight(e.target.checked)} className="input-cover" />
                Đèn flash
              </label>
              <SnowToggle enabled={settings.snowEnabled} onChange={(enabled) => dispatch({ type: 'set-snow', enabled })} />
              <CameraPicker devices={camera.devices} deviceId={camera.stream?.getVideoTracks()[0]?.getSettings().deviceId ?? null} onChange={(id) => void camera.switchDevice(id)} />
              <PhotoUpload onPhotos={(photos) => void addPhotos(photos)} />
            </div>
          </div>
        </section>

        <aside className={`${SIDE_PANEL} ${pending === null ? '' : 'max-lg:contents!'}`}>
          <div className="flex items-baseline gap-3 max-lg:sr-only">
            <h2 className="font-display text-3xl font-semibold short:text-2xl">{activeTab.title}</h2>
            <p className="meta">{counts[tab]} {activeTab.unit}</p>
          </div>
          <div role="radiogroup" aria-label="Nhóm lựa chọn" className={`flex gap-1.5 ${hideWhenPending}`}>
            {TABS.map((t) => (
              <label key={t.id} className="relative cursor-pointer rounded-xl border border-line bg-surface px-4 py-2.5 short:py-2 has-checked:border-rose-ring has-checked:bg-rose has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
                <input type="radio" name="picker-tab" checked={tab === t.id} onChange={() => setTab(t.id)} className="input-cover" />
                {t.label}
              </label>
            ))}
          </div>
          <div ref={optionsRef} data-scroll-fade className={`scroll-fade flex min-h-0 flex-col gap-3 lg:flex-1 lg:overflow-y-auto lg:p-1.5 ${hideWhenPending}`}>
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
                {separating && <p role="status" className="text-sm text-muted">Đang tách nền…</p>}
                {segmenterFailed && <p role="status" className="text-sm text-muted">Chưa tải được phông ảo, đang dùng nền thật.</p>}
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
                  <button type="button" aria-pressed={settings.glow} onClick={() => dispatch({ type: 'set-glow', glow: !settings.glow })} className="pill self-start bg-surface">
                    Đèn lung linh
                  </button>
                )}
              </>
            )}
          </div>
          {pending === null ? (
            <div role="group" aria-label="Điều khiển máy ảnh" className="dock flex shrink-0 items-center gap-4 max-lg:grid-cols-[1fr_auto_1fr] max-lg:gap-3">
              <div aria-hidden="true" className="flex min-w-0 justify-start lg:hidden">
                <span style={{ aspectRatio: frame ? slotAspect(frame, Math.max(lastShotIndex, 0)) : 1.5 }} className={`block h-14 overflow-hidden rounded-lg ${lastShotIndex >= 0 ? 'bg-surface' : 'border border-line'}`}>
                  {frame && lastShotIndex >= 0 && <Thumb shot={shots[lastShotIndex]!} aspect={slotAspect(frame, lastShotIndex)} />}
                </span>
              </div>
              <button
                type="button"
                disabled={!stopping && !canShoot}
                aria-label={stopping ? 'Dừng đếm' : undefined}
                onClick={stopping ? cancelCountdown : startCountdown}
                className="grid size-20 shrink-0 place-items-center rounded-full border-2 border-text p-1.5 transition-transform active:scale-95 disabled:opacity-40 lg:size-28 short:size-[4.5rem]"
              >
                <span className="grid size-full place-items-center rounded-full bg-accent text-lg font-semibold text-accent-text">
                  {stopping ? <span aria-hidden="true" className="size-6 rounded-[4px] bg-accent-text" /> : 'Chụp'}
                </span>
              </button>
              <kbd className="hint-fine rounded-lg bg-surface px-3 py-1.5 text-sm font-medium max-lg:hidden">Space</kbd>
              <div className="flex justify-end lg:hidden">
                <button
                  type="button"
                  aria-label="Lật ảnh"
                  aria-pressed={settings.mirror}
                  onClick={() => dispatch({ type: 'set-mirror', mirror: !settings.mirror })}
                  className="grid size-12 place-items-center rounded-full border border-line bg-bg aria-pressed:border-rose-ring aria-pressed:bg-rose"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3v18M8 7 3 18h5zM16 7l5 11h-5z" />
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            <div role="group" aria-label="Điều khiển máy ảnh" className="dock flex shrink-0 items-center gap-3 max-lg:grid-cols-2">
              <button type="button" disabled={!idle} onClick={() => retake(pending)} className="h-14 rounded-full border border-text/30 px-6 text-lg font-semibold disabled:opacity-40 lg:h-16 lg:px-8 short:h-12">
                Chụp lại
              </button>
              <button ref={keepRef} type="button" disabled={!idle} onClick={keep} className="h-14 rounded-full bg-accent px-6 text-lg font-semibold text-accent-text disabled:opacity-40 lg:h-16 lg:px-8 short:h-12">
                {shots.includes(null) ? 'Chụp tiếp' : 'Xong'}
              </button>
            </div>
          )}
        </aside>
      </div>
      <div aria-hidden="true" data-on={flashOn} className="flash-overlay pointer-events-none fixed inset-0 z-50" />
    </main>
  )
}
