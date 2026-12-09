// One `step` variable instead of a router.
import { useReducer, useState } from 'react'
import { CaptureScreen } from './screens/capture-screen'
import { OpenInBrowserScreen } from './screens/open-in-browser-screen'
import { ResultScreen } from './screens/result-screen'
import { ReviewScreen } from './screens/review-screen'
import { StartScreen } from './screens/start-screen'
import { detectBrowserEnvironment } from './camera/browser-environment'
import { contentPacks } from './content'
import { activeSeason, orderPacks } from './season/season'
import { captureSessionReducer, createInitialState } from './session/capture-session'

export type Step = 'start' | 'capture' | 'review' | 'result' | 'open-in-browser'

function loadPacks() {
  const season = activeSeason(new Date(), location.search)
  document.documentElement.dataset.season = season ?? ''
  return orderPacks(contentPacks(), season)
}

export function App() {
  const [step, setStep] = useState<Step>(() => (detectBrowserEnvironment().inAppName ? 'open-in-browser' : 'start'))
  const [packs] = useState(loadPacks)
  const [session, dispatch] = useReducer(captureSessionReducer, packs, (p) => createInitialState(p.flatMap((x) => x.frames)[0]))
  switch (step) {
    case 'start':
      return <StartScreen onStart={() => setStep('capture')} />
    case 'capture':
      return <CaptureScreen packs={packs} session={session} dispatch={dispatch} onDone={() => setStep('review')} />
    case 'review':
      return <ReviewScreen onDone={() => setStep('result')} />
    case 'result':
      return <ResultScreen onRestart={() => setStep('start')} />
    case 'open-in-browser':
      return <OpenInBrowserScreen environment={detectBrowserEnvironment()} />
  }
}
