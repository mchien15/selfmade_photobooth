// One `step` variable instead of a router.
import { useEffect, useReducer, useRef, useState } from 'react'
import { CaptureScreen } from './screens/capture-screen'
import { OpenInBrowserScreen } from './screens/open-in-browser-screen'
import { ResultScreen } from './screens/result-screen'
import { ReviewScreen } from './screens/review-screen'
import { StartScreen } from './screens/start-screen'
import { detectBrowserEnvironment } from './camera/browser-environment'
import { contentPacks } from './content'
import { SeasonLayer } from './season/season-layer'
import { activeSeason, orderPacks } from './season/season'
import { pickTheme, saveTheme, savedTheme, ThemeContext, type Theme } from './season/theme'
import { captureSessionReducer, createInitialState, freeSlots } from './session/capture-session'
import { slotAspect } from './frames/frames'
import { bitmapToJpeg } from './share/export-shots'

// 'session' shows capture or review, chosen by session.step.
export type Step = 'start' | 'session' | 'result' | 'open-in-browser'

function loadPacks() {
  const season = activeSeason(new Date(), location.search)
  document.documentElement.dataset.season = season ?? ''
  return orderPacks(contentPacks(), season)
}

// Noel only: one look per visit, also set on <html> so later screens can follow it.
function loadTheme() {
  if (document.documentElement.dataset.season !== 'noel') return null
  const theme = pickTheme(location.search, Math.random, savedTheme())
  document.documentElement.dataset.theme = theme
  return theme
}

const startStep = (): Step => (detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'start')

export function App() {
  const [step, setStep] = useState<Step>(startStep)
  const [packs] = useState(loadPacks)
  const [theme, setThemeState] = useState(loadTheme)
  const setTheme = (t: Theme) => {
    document.documentElement.dataset.theme = t // before the re-render: screens read it
    saveTheme(t)
    setThemeState(t)
  }
  const [date, setDate] = useState(() => new Date())
  const [session, dispatch] = useReducer(captureSessionReducer, packs, (p) => createInitialState(p.flatMap((x) => x.frames)[0]))
  // Close bitmaps that left the session (a 12 MP photo is ~48 MB). A replaced photo stays in `discarded` until its JPEG is ready.
  const open = useRef(new Set<ImageBitmap>())
  const compressing = useRef(false) // one at a time: each compression needs a full-size canvas, and iOS has little canvas memory
  const [retries, retry] = useReducer((n: number) => n + 1, 0)
  const failed = useRef(new WeakSet<ImageBitmap>())
  useEffect(() => {
    const now = new Set<ImageBitmap>()
    session.shots.forEach((s) => s && now.add(s.image))
    session.discarded.forEach((d) => d.image instanceof ImageBitmap && now.add(d.image))
    open.current.forEach((b) => !now.has(b) && b.close())
    open.current = now
    const next = session.discarded.find((d) => d.image instanceof ImageBitmap && !failed.current.has(d.image))?.image as ImageBitmap | undefined
    if (!next || compressing.current) return
    compressing.current = true
    bitmapToJpeg(next).then(
      (blob) => {
        compressing.current = false
        dispatch({ type: 'compress-discarded', bitmap: next, blob }) // the state change picks the next one
      },
      (e) => {
        console.error('compress discarded photo failed', e) // closed by a restart meanwhile, or no memory: the bitmap stays until then
        failed.current.add(next)
        compressing.current = false
        retry() // the photo keeps its bitmap; go on with the next one
      },
    )
  }, [session.shots, session.discarded, retries])
  const restart = () => {
    dispatch({ type: 'restart' })
    setDate(new Date())
    setStep(detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'session') // no camera in in-app browsers
  }
  // In-app browsers have no camera: photos picked on the open-in-browser screen go straight into the session.
  const addPhotos = (photos: ImageBitmap[]) => {
    const free = session.shots.filter((s) => !s).length
    photos.slice(free).forEach((p) => p.close())
    const slots = freeSlots(session)
    const frame = packs.flatMap((p) => p.frames).find((f) => f.id === session.settings.frameId)
    dispatch({ type: 'add-photos', shots: photos.slice(0, free).map((image, i) => ({ shotIndex: i, image, mirror: false, mask: null, particles: null, slotAspect: frame && slotAspect(frame, slots[i]) })) })
    setStep('session')
  }
  const screen = (() => {
    switch (step) {
      case 'start':
        return <StartScreen packs={packs} theme={theme} onStart={() => setStep('session')} />
      case 'session':
        return session.step === 'review' ? (
          <ReviewScreen packs={packs} session={session} dispatch={dispatch} date={date} onDone={() => setStep('result')} onRestart={restart} />
        ) : (
          <CaptureScreen packs={packs} session={session} dispatch={dispatch} />
        )
      case 'result':
        return <ResultScreen packs={packs} session={session} date={date} onBack={() => setStep('session')} onRestart={restart} />
      case 'open-in-browser':
        return <OpenInBrowserScreen environment={detectBrowserEnvironment()} onPhotos={addPhotos} packs={packs} theme={theme} />
    }
  })()
  return (
    <>
      <SeasonLayer />
      <ThemeContext value={{ theme, setTheme }}>{screen}</ThemeContext>
    </>
  )
}
