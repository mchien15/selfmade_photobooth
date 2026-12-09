import { useEffect, useReducer } from 'react'
import type { FrameDef, SeasonPack } from '../contracts'
import { loadFrame } from '../frames/frames'
import painter from '../frames/test-frames/test-strip/paint'
import testStrip from '../frames/test-frames/test-strip/frame.json'
import { ReviewScreen } from '../screens/review-screen'
import { captureSessionReducer, createInitialState } from '../session/capture-session'

const variant = (id: string, name: string, patch: Partial<FrameDef>) => loadFrame({ json: { ...(testStrip as FrameDef), id, name, ...patch }, painter })!
const frames = [
  variant('a', 'Khung A', {}),
  variant('b', 'Khung B', {
    texts: [{ content: '{field:list}', x: 200, y: 660, font: 'Be Vietnam Pro', size: 40, colorKey: 'text', align: 'center' }],
    fields: [{ id: 'list', label: 'Danh sách', kind: 'choice', options: ['NAUGHTY', 'NICE'], defaultValue: 'NAUGHTY' }],
  }),
  // Three shots: must not be offered next to the two-shot frames.
  variant('c', 'Khung C', { slots: testStrip.slots.map(({ shotIndex: _, ...s }) => s) as FrameDef['slots'] }),
]
const DATE = new Date(2026, 11, 24)
const packs: SeasonPack[] = [{ id: 'test', name: 'Thử', backdrops: [], frames }]

function photo(color: string) {
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 240
  const ctx = c.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 320, 240)
  ctx.fillStyle = '#fff'
  ctx.fillRect(110, 70, 100, 100)
  return createImageBitmap(c)
}

/** /debug?review: the review screen alone with two-shot test frames, so field inputs can be tried without a camera. */
export function ReviewChecks() {
  const [session, dispatch] = useReducer(captureSessionReducer, frames[0], createInitialState)
  useEffect(() => {
    void Promise.all(['#c0392b', '#2980b9'].map(photo)).then((images) =>
      dispatch({ type: 'add-photos', shots: images.map((image, shotIndex) => ({ shotIndex, image, mirror: false, mask: null, particles: null })) }),
    )
  }, [])
  return session.step === 'review' ? (
    <ReviewScreen packs={packs} session={session} dispatch={dispatch} date={DATE} onDone={() => {}} onRestart={() => {}} />
  ) : null
}
