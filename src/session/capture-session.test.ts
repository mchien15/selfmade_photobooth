import { describe, expect, it } from 'vitest'
import type { BackdropDef, CapturedShot, FrameDef, FrameSlot } from '../contracts'
import { captureSessionReducer, captureStepNumber, createInitialState, freeSlots, retakeTarget, type CaptureAction, type CaptureSessionState } from './capture-session'

const slot = (shotIndex?: number): FrameSlot => ({ x: 0, y: 0, width: 100, height: 80, shotIndex })
const makeFrame = (id: string, slots: FrameSlot[], suggestedPresetId?: FrameDef['suggestedPresetId']): FrameDef => ({
  id,
  name: id,
  width: 600,
  height: 1800,
  slots,
  texts: [],
  colorways: [{ id: `${id}-cw`, name: 'cw', colors: {} }],
  suggestedPresetId,
})
const strip3 = makeFrame('strip3', [slot(), slot(), slot()])
// 8 slots, each shot shown twice: needs 4 photos.
const grid8 = makeFrame('grid8', [0, 0, 1, 1, 2, 2, 3, 3].map(slot))
const shot = (n = 0) => ({ shotIndex: n, image: {} as ImageBitmap, mirror: true, mask: null, particles: null }) satisfies CapturedShot
const run = (state: CaptureSessionState, ...actions: CaptureAction[]) => actions.reduce(captureSessionReducer, state)
/** One shot taken and kept: "Chụp tiếp". */
const take = (n = 0): CaptureAction[] => [{ type: 'capture', shot: shot(n) }, { type: 'keep' }]
const backdrop = (suggestedPresetId?: BackdropDef['suggestedPresetId']): BackdropDef => ({ id: 'b', name: 'b', paint() {}, suggestedPresetId })

describe('capture session follows frame shot count', () => {
  it.each([
    ['3-slot strip needs 3 photos', strip3, 3],
    ['8 slots repeated into 4 shots need 4 photos', grid8, 4],
  ])('%s', (_name, frame, count) => {
    let state = createInitialState(frame)
    expect(state.shots).toHaveLength(count)
    for (let i = 0; i < count; i++) {
      expect(state.step).toBe('capture')
      state = run(state, ...take())
    }
    expect(state.step).toBe('review')
    expect(state.shots.map((s) => s?.shotIndex)).toEqual([...Array(count).keys()])
  })

  it('retaking shot 2 replaces only shot 2', () => {
    const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
    const before = full.shots
    const retaken = run(full, { type: 'retake', index: 1 }, ...take())
    expect(retaken.step).toBe('review')
    expect(retaken.shots[0]).toBe(before[0])
    expect(retaken.shots[1]).not.toBe(before[1])
    expect(retaken.shots[2]).toBe(before[2])
  })

  it('changing to a frame with another shot count clears shots', () => {
    const one = run(createInitialState(strip3), ...take())
    expect(run(one, { type: 'select-frame', frame: makeFrame('same', [slot(), slot(), slot()]) }).shots[0]).not.toBeNull()
    const other = run(one, { type: 'select-frame', frame: grid8 })
    expect(other.shots).toEqual([null, null, null, null])
    expect(other.activeShotIndex).toBe(0)
    expect(other.settings.frameId).toBe('grid8')
    expect(other.settings.colorwayId).toBe('grid8-cw')
  })

  it('a suggested preset follows the chosen frame or backdrop', () => {
    const state = createInitialState(strip3)
    expect(run(state, { type: 'select-frame', frame: makeFrame('f', [slot()], 'rosy-bright') }).settings.presetId).toBe('rosy-bright')
    const afterBackdrop = run(state, { type: 'select-backdrop', backdrop: backdrop('classic-bw') })
    expect(afterBackdrop.settings.presetId).toBe('classic-bw')
    expect(afterBackdrop.settings.smoothing).toBe(15)
    expect(run(afterBackdrop, { type: 'select-backdrop', backdrop: null }).settings.backdropId).toBe('none')
    expect(run(afterBackdrop, { type: 'select-backdrop', backdrop: backdrop() }).settings.presetId).toBe('classic-bw')
  })

  it('items from a seasonal pack turn snow on', () => {
    const state = createInitialState(strip3)
    expect(state.settings.snowEnabled).toBe(false)
    expect(run(state, { type: 'select-backdrop', backdrop: backdrop(), season: 'noel' }).settings.snowEnabled).toBe(true)
    expect(run(state, { type: 'select-frame', frame: grid8, season: 'noel' }).settings.snowEnabled).toBe(true)
    expect(run(state, { type: 'select-backdrop', backdrop: backdrop() }).settings.snowEnabled).toBe(false)
  })

  it('uploaded photos fill empty slots in order', () => {
    const state = run(createInitialState(strip3), ...take(), { type: 'add-photos', shots: [shot(), shot(), shot()] })
    expect(state.shots.every(Boolean)).toBe(true)
    expect(state.step).toBe('review')
  })

  it('R retakes the latest captured shot, or the selected one', () => {
    const empty = createInitialState(strip3)
    expect(retakeTarget(empty)).toBeNull()
    const two = run(empty, ...take(), ...take())
    expect(retakeTarget(two)).toBe(1)
    expect(retakeTarget(run(two, { type: 'retake', index: 0 }))).toBe(0)
  })
})

describe('review edits settings and restarts', () => {
  const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
  it('sets colorway, field, glow and stickers', () => {
    const sticker = { id: 's1', stickerId: 'star', x: 0.5, y: 0.5, scale: 0.2, rotation: 0 }
    const { settings } = run(
      full,
      { type: 'set-colorway', colorwayId: 'red' },
      { type: 'set-field', id: 'name', value: 'An' },
      { type: 'set-glow', glow: true },
      { type: 'set-stickers', stickers: [sticker] },
    )
    expect(settings).toMatchObject({ colorwayId: 'red', fieldValues: { name: 'An' }, glow: true, stickers: [sticker] })
    expect(full.step).toBe('review')
  })
  it('restart empties shots and keeps settings', () => {
    const state = run(full, { type: 'set-glow', glow: true }, { type: 'restart' })
    expect(state).toMatchObject({ step: 'capture', activeShotIndex: 0, shots: [null, null, null] })
    expect(state.settings.glow).toBe(true)
  })
  it('restart clears stickers but keeps typed fields', () => {
    const sticker = { id: 's1', stickerId: 'star', x: 0.5, y: 0.5, scale: 0.2, rotation: 0 }
    const { settings } = run(full, { type: 'set-field', id: 'name', value: 'An' }, { type: 'set-stickers', stickers: [sticker] }, { type: 'restart' })
    expect(settings.stickers).toEqual([])
    expect(settings.fieldValues).toEqual({ name: 'An' })
  })
})

it('an uploaded photo replaces the retaken slot when no slot is free', () => {
  const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
  const photo = { ...shot(9), image: { id: "new" } as unknown as ImageBitmap }
  const state = run(full, { type: 'retake', index: 1 }, { type: 'add-photos', shots: [photo] })
  expect(state.step).toBe('review')
  expect(state.shots[1]!.image).toBe(photo.image)
  expect(state.shots[0]).toBe(full.shots[0])
})

it('step 1 until the first shot starts, then step 2', () => {
  const fresh = createInitialState(strip3)
  expect(captureStepNumber(fresh.shots, false)).toBe(1)
  expect(captureStepNumber(fresh.shots, true)).toBe(2)
  expect(captureStepNumber(run(fresh, ...take()).shots, false)).toBe(2)
})

describe('keep or retake each shot', () => {
  const photo = (id: string) => ({ ...shot(), image: { id } as unknown as ImageBitmap })
  const afterShot = run(createInitialState(strip3), { type: 'capture', shot: photo('a') })

  it('a new shot waits for keep or retake before moving on', () => {
    expect(afterShot).toMatchObject({ pending: 0, activeShotIndex: 0, step: 'capture' })
    expect(run(afterShot, { type: 'keep' })).toMatchObject({ pending: null, activeShotIndex: 1, step: 'capture' })
    const last = run(createInitialState(makeFrame('one', [slot()])), { type: 'capture', shot: shot() })
    expect(last.step).toBe('capture')
    expect(run(last, { type: 'keep' }).step).toBe('review')
  })

  it.each([
    ['retake then shoot again', [{ type: 'retake', index: 0 }]],
    ['retake a slot from the strip', [{ type: 'keep' }, { type: 'retake', index: 0 }]],
  ] as const)('a replaced photo goes to the discarded list: %s', (_n, steps) => {
    const state = run(afterShot, ...steps, { type: 'capture', shot: photo('b') })
    expect(state.shots[0]!.image).toMatchObject({ id: 'b' })
    expect(state.discarded.map((d) => d.image)).toEqual([afterShot.shots[0]!.image])
    expect(state.pending).toBe(0)
  })

  it('an uploaded photo that replaces a slot also goes to the discarded list', () => {
    const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
    const state = run(full, { type: 'retake', index: 1 }, { type: 'add-photos', shots: [photo('u')] })
    expect(state.discarded).toHaveLength(1)
    expect(state.discarded[0].image).toBe(full.shots[1]!.image)
  })

  it('discarded photos survive review and capture, and restart empties them', () => {
    const state = run(afterShot, { type: 'retake', index: 0 }, { type: 'capture', shot: photo('b') }, { type: 'keep' })
    expect(run(state, { type: 'retake', index: 0 }).discarded).toHaveLength(1)
    expect(run(state, { type: 'restart' }).discarded).toEqual([])
  })

  it('changing the frame keeps the pending photo, or discards it with the rest', () => {
    expect(run(afterShot, { type: 'select-frame', frame: makeFrame('same', [slot(), slot(), slot()]) })).toMatchObject({ pending: 0, discarded: [] })
    const other = run(afterShot, { type: 'select-frame', frame: grid8 })
    expect(other.pending).toBeNull()
    expect(other.discarded.map((d) => d.image)).toEqual([afterShot.shots[0]!.image])
  })

  it('a compressed photo replaces its bitmap in the discarded list', () => {
    const state = run(afterShot, { type: 'retake', index: 0 }, { type: 'capture', shot: photo('b') })
    const blob = new Blob(['x'])
    const done = run(state, { type: 'compress-discarded', bitmap: state.discarded[0].image as ImageBitmap, blob })
    expect(done.discarded[0].image).toBe(blob)
  })

  it('cancelling a retake brings the keep or retake buttons back', () => {
    const retaking = run(afterShot, { type: 'retake', index: 0 })
    expect(retaking.pending).toBeNull()
    expect(run(retaking, { type: 'cancel-retake' }).pending).toBe(0)
    // An empty active slot has nothing to decide on.
    expect(run(afterShot, { type: 'keep' }, { type: 'cancel-retake' }).pending).toBeNull()
  })

  it('a retake from review asks keep or retake first, and Xong goes back to review', () => {
    const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
    const asked = run(full, { type: 'retake', index: 1, decide: true })
    expect(asked).toMatchObject({ step: 'capture', activeShotIndex: 1, pending: 1 })
    expect(run(asked, { type: 'keep' }).step).toBe('review')
    expect(run(full, { type: 'retake', index: 1 }).pending).toBeNull()
  })

  it('free slots are the empty ones, or the selected one when all are filled', () => {
    expect(freeSlots(afterShot)).toEqual([1, 2])
    const full = run(createInitialState(strip3), ...[1, 2, 3].flatMap(() => take()))
    expect(freeSlots(run(full, { type: 'retake', index: 1 }))).toEqual([1])
  })
})
