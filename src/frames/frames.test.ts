import { describe, expect, it, vi } from 'vitest'
import type { FrameDef } from '../contracts'
import testFrame from './test-frames/test-strip/frame.json'
import { loadFrame, shotCount, slotAspect, validateFrame } from './frames'

const base = testFrame as FrameDef
const withText = (patch: object): FrameDef => ({ ...base, texts: [{ ...base.texts[0], ...patch }] })

describe('validateFrame', () => {
  it('accepts the test frame', () => {
    expect(validateFrame(base)).toEqual([])
  })

  it.each([
    ['no slots', { ...base, slots: [] }, 'no slots'],
    ['slot outside frame', { ...base, slots: [{ x: 300, y: 0, width: 200, height: 100 }] }, 'outside'],
    ['shotIndex gap', { ...base, slots: [{ x: 0, y: 0, width: 10, height: 10, shotIndex: 1 }] }, 'shotIndex'],
    ['unknown colorKey', withText({ colorKey: 'nope' }), 'colorKey'],
    ['unknown field', withText({ content: '{field:x}' }), 'field'],
    ['unknown font', withText({ font: 'Comic Sans' }), 'font'],
    ['text too small', withText({ size: 20 }), 'small'],
  ])('rejects invalid frame with reason: %s', (_name, frame, reason) => {
    const errors = validateFrame(frame as FrameDef)
    expect(errors.length).toBeGreaterThan(0)
    expect(errors.join()).toContain(reason)
    expect(errors.join()).toContain(base.id)
  })

  it('loadFrame returns null and logs for invalid frame', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(loadFrame({ json: { ...base, slots: [] } })).toBeNull()
    expect(spy).toHaveBeenCalled()
    expect(loadFrame({ json: base })?.id).toBe(base.id)
  })
})

it('counts shots and reuses aspect for repeated slots', () => {
  expect(shotCount(base)).toBe(2)
  expect(slotAspect(base, 0)).toBe(1.5)
})
