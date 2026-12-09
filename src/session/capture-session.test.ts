import { describe, expect, it } from 'vitest'
import type { BackdropDef, CapturedShot, FrameDef, FrameSlot } from '../contracts'
import { captureSessionReducer, captureStepNumber, createInitialState, retakeTarget, type CaptureAction, type CaptureSessionState } from './capture-session'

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
      state = run(state, { type: 'capture', shot: shot() })
    }
    expect(state.step).toBe('review')
    expect(state.shots.map((s) => s?.shotIndex)).toEqual([...Array(count).keys()])
  })

  it('retaking shot 2 replaces only shot 2', () => {
    const full = run(createInitialState(strip3), ...[1, 2, 3].map(() => ({ type: 'capture', shot: shot() }) as const))
    const before = full.shots
    const retaken = run(full, { type: 'retake', index: 1 }, { type: 'capture', shot: shot() })
    expect(retaken.step).toBe('review')
    expect(retaken.shots[0]).toBe(before[0])
    expect(retaken.shots[1]).not.toBe(before[1])
    expect(retaken.shots[2]).toBe(before[2])
  })

  it('changing to a frame with another shot count clears shots', () => {
    const one = run(createInitialState(strip3), { type: 'capture', shot: shot() })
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
    const state = run(createInitialState(strip3), { type: 'capture', shot: shot() }, { type: 'add-photos', shots: [shot(), shot(), shot()] })
    expect(state.shots.every(Boolean)).toBe(true)
    expect(state.step).toBe('review')
  })

  it('R retakes the latest captured shot, or the selected one', () => {
    const empty = createInitialState(strip3)
    expect(retakeTarget(empty)).toBeNull()
    const two = run(empty, { type: 'capture', shot: shot() }, { type: 'capture', shot: shot() })
    expect(retakeTarget(two)).toBe(1)
    expect(retakeTarget(run(two, { type: 'retake', index: 0 }))).toBe(0)
  })
})

describe('review edits settings and restarts', () => {
  const full = run(createInitialState(strip3), ...[1, 2, 3].map(() => ({ type: 'capture', shot: shot() }) as const))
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
  const full = run(createInitialState(strip3), ...[1, 2, 3].map(() => ({ type: 'capture', shot: shot() }) as const))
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
  expect(captureStepNumber(run(fresh, { type: 'capture', shot: shot() }).shots, false)).toBe(2)
})
