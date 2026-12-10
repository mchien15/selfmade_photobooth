// One `step` variable instead of a router.
import { flushSync } from 'react-dom'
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
import { revealTheme } from './season/reveal-theme'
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

type View = 'start' | 'capture' | 'review' | 'result'
const RANK: Record<View, number> = { start: 0, capture: 1, review: 2, result: 3 }
const viewOf = (step: Step, sessionStep: 'capture' | 'review'): View | null =>
  step === 'session' ? sessionStep : step === 'start' || step === 'result' ? step : null

const startStep = (): Step => (detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'start')

export function App() {
  const [step, setStep] = useState<Step>(startStep)
  const [packs] = useState(loadPacks)
  const [theme, setThemeState] = useState(loadTheme)
  const setTheme = (t: Theme, from?: HTMLElement) => {
    saveTheme(t)
    revealTheme(from, () => {
      document.documentElement.dataset.theme = t // before the re-render: screens read it
      flushSync(() => setThemeState(t))
    })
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
  // Browser back and the iOS swipe go one screen back. history.state is { view, i }: i counts our entries, the first is 0.
  // Moving to a later screen pushes an entry; moving to an earlier one rewinds to that screen's entry, so no dead entries pile up.
  const view = viewOf(step, session.step)
  const latest = useRef({ session, view })
  latest.current = { session, view }
  const reloadDepth = useRef<number>(history.state?.i ?? 0) // state outlives a reload, the session does not
  const entry = useRef<number>(history.state?.i ?? 0) // i of the entry we are on
  const settling = useRef(false) // popstates of our own rewind are not user navigation
  // Go back `n` entries, then rewrite the entry we land on.
  const rewind = (n: number, state: { view: View; i: number } | null) => {
    settling.current = true
    addEventListener('popstate', () => {
      history.replaceState(state, '')
      entry.current = 0
      settling.current = false
    }, { once: true })
    history.go(-n)
  }
  useEffect(() => {
    if (reloadDepth.current > 0) {
      rewind(reloadDepth.current, startStep() === 'start' ? { view: 'start', i: 0 } : null) // the in-app browser has no start screen
      reloadDepth.current = 0
      return
    }
    const at = history.state as { view: View; i: number } | null
    if (!view || at?.view === view) return // arrived by popstate: the entry already exists
    if (!at?.view) history.replaceState({ view, i: 0 }, '')
    else if (RANK[view] > RANK[at.view]) {
      history.pushState({ view, i: at.i + 1 }, '')
      entry.current = at.i + 1
    }
    else if (RANK[at.view] - RANK[view] <= at.i) history.go(RANK[view] - RANK[at.view])
    else if (at.i === 0) history.replaceState({ view, i: 0 }, '')
    else rewind(at.i, { view, i: 0 }) // the in-app path starts mid-flow: reuse its first entry, never leave the page
  }, [view])
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (settling.current) return
      const to = e.state?.view as View | undefined
      const here = entry.current
      entry.current = e.state?.i ?? here
      const { session: s, view: now } = latest.current
      if (!to || !now) return
      if (to === 'start') setStep('start')
      else if (to === 'capture') {
        setStep('session')
        if (s.step === 'review') dispatch({ type: 'retake', index: s.shots.length - 1 }) // every shot stays; any slot can be retaken
      } else if (!s.shots.includes(null)) {
        if (s.step !== 'review') dispatch({ type: 'open-review' })
        setStep(to === 'review' ? 'session' : 'result')
      } else history.go(here - e.state.i) // forward to a screen that is not ready: step back to where we were
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])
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
        return <ResultScreen packs={packs} session={session} date={date} onBack={() => history.back()} onRestart={restart} />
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
