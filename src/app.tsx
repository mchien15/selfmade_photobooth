// One `step` variable instead of a router.
import { useEffect, useReducer, useRef, useState } from 'react'
import { CaptureScreen } from './screens/capture-screen'
import { OpenInBrowserScreen } from './screens/open-in-browser-screen'
import { ResultScreen } from './screens/result-screen'
import { ReviewScreen } from './screens/review-screen'
import { StartScreen } from './screens/start-screen'
import { detectBrowserEnvironment } from './camera/browser-environment'
import { contentPacks } from './content'
import { activeSeason, orderPacks } from './season/season'
import { captureSessionReducer, createInitialState } from './session/capture-session'

// 'session' shows capture or review, chosen by session.step.
export type Step = 'start' | 'session' | 'result' | 'open-in-browser'

function loadPacks() {
  const season = activeSeason(new Date(), location.search)
  document.documentElement.dataset.season = season ?? ''
  return orderPacks(contentPacks(), season)
}

const startStep = (): Step => (detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'start')

export function App() {
  const [step, setStep] = useState<Step>(startStep)
  const [packs] = useState(loadPacks)
  const [date, setDate] = useState(() => new Date())
  const [session, dispatch] = useReducer(captureSessionReducer, packs, (p) => createInitialState(p.flatMap((x) => x.frames)[0]))
  // Close bitmaps of shots that were replaced or dropped (a 12 MP photo is ~48 MB).
  const previousShots = useRef(session.shots)
  useEffect(() => {
    const kept = new Set(session.shots.map((s) => s?.image))
    previousShots.current.forEach((s) => s && !kept.has(s.image) && s.image.close())
    previousShots.current = session.shots
  }, [session.shots])
  const restart = () => {
    dispatch({ type: 'restart' })
    setDate(new Date())
    setStep(detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'session') // no camera in in-app browsers
  }
  // In-app browsers have no camera: photos picked on the open-in-browser screen go straight into the session.
  const addPhotos = (photos: ImageBitmap[]) => {
    const free = session.shots.filter((s) => !s).length
    photos.slice(free).forEach((p) => p.close())
    dispatch({ type: 'add-photos', shots: photos.slice(0, free).map((image, shotIndex) => ({ shotIndex, image, mirror: false, mask: null, particles: null })) })
    setStep('session')
  }
  switch (step) {
    case 'start':
      return <StartScreen packs={packs} onStart={() => setStep('session')} />
    case 'session':
      return session.step === 'review' ? (
        <ReviewScreen packs={packs} session={session} dispatch={dispatch} date={date} onDone={() => setStep('result')} onRestart={restart} />
      ) : (
        <CaptureScreen packs={packs} session={session} dispatch={dispatch} />
      )
    case 'result':
      return <ResultScreen packs={packs} session={session} date={date} onBack={() => setStep('session')} onRestart={restart} />
    case 'open-in-browser':
      return <OpenInBrowserScreen environment={detectBrowserEnvironment()} onPhotos={addPhotos} />
  }
}
