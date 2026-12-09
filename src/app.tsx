// Stub, owned by Phase 07. One `step` variable instead of a router.
import { useState } from 'react'
import { CaptureScreen } from './screens/capture-screen'
import { OpenInBrowserScreen } from './screens/open-in-browser-screen'
import { ResultScreen } from './screens/result-screen'
import { ReviewScreen } from './screens/review-screen'
import { StartScreen } from './screens/start-screen'
import { detectBrowserEnvironment } from './camera/browser-environment'

export type Step = 'start' | 'capture' | 'review' | 'result' | 'open-in-browser'

export function App() {
  const [step, setStep] = useState<Step>('start')
  switch (step) {
    case 'start':
      return <StartScreen onStart={() => setStep('capture')} />
    case 'capture':
      return <CaptureScreen onDone={() => setStep('review')} />
    case 'review':
      return <ReviewScreen onDone={() => setStep('result')} />
    case 'result':
      return <ResultScreen onRestart={() => setStep('start')} />
    case 'open-in-browser':
      return <OpenInBrowserScreen environment={detectBrowserEnvironment()} />
  }
}
