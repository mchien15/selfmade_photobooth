import { describe, expect, it, vi } from 'vitest'
import type { FrameDef } from '../contracts'
import testFrame from './test-frames/test-strip/frame.json'
import { contentPacks } from '../content'
import { loadFrame, paperColor, shotCount, slotAspect, validateFrame } from './frames'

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
    ['text too small', withText({ size: 10 }), 'small'],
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

it('every content frame.json is valid and loads', () => {
  const files = Object.entries(import.meta.glob<{ default: FrameDef }>('../content/*/frames/*/frame.json', { eager: true }))
  expect(files.length).toBeGreaterThan(0)
  for (const [path, m] of files) expect(validateFrame(m.default), path).toEqual([])
  expect(contentPacks().flatMap((p) => p.frames)).toHaveLength(files.length)
})

it.each([
  ['paper colour', { paper: '#111111', bg: '#222222' }, '#111111'],
  ['bg when no paper', { bg: '#222222', plaidBase: '#333333' }, '#222222'],
  ['plaid base last', { plaidBase: '#333333' }, '#333333'],
  ['white when none', {}, '#ffffff'],
])('paper colour falls back: %s', (_name, colors, expected) => {
  expect(paperColor({ ...base, colorways: [{ id: 'a', name: 'a', colors }] }, 'a')).toBe(expected)
})

it('paper colour follows the chosen colorway', () => {
  const frame = { ...base, colorways: [{ id: 'a', name: 'a', colors: { paper: '#111111' } }, { id: 'b', name: 'b', colors: { paper: '#222222' } }] }
  expect(paperColor(frame, 'b')).toBe('#222222')
  expect(paperColor(frame, 'missing')).toBe('#111111')
})
