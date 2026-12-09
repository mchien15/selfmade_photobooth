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

export function App() {
  const [step, setStep] = useState<Step>(() => (detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'start'))
  const [packs] = useState(loadPacks)
  const [session, dispatch] = useReducer(captureSessionReducer, packs, (p) => createInitialState(p.flatMap((x) => x.frames)[0]))
  // Close bitmaps of shots that were replaced or dropped (a 12 MP photo is ~48 MB).
  const previousShots = useRef(session.shots)
  useEffect(() => {
    const kept = new Set(session.shots.map((s) => s?.image))
    previousShots.current.forEach((s) => s && !kept.has(s.image) && s.image.close())
    previousShots.current = session.shots
  }, [session.shots])
  switch (step) {
    case 'start':
      return <StartScreen onStart={() => setStep('session')} />
    case 'session':
      return session.step === 'review' ? (
        <ReviewScreen onDone={() => setStep('result')} />
      ) : (
        <CaptureScreen packs={packs} session={session} dispatch={dispatch} />
      )
    case 'result':
      return <ResultScreen onRestart={() => setStep('start')} />
    case 'open-in-browser':
      return <OpenInBrowserScreen environment={detectBrowserEnvironment()} />
  }
}
