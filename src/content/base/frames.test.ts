import { describe, expect, it } from 'vitest'
import type { FrameDef } from '../../contracts'
import { validateFrame } from '../../frames/frames'

const files = import.meta.glob<{ default: FrameDef }>('./frames/*/frame.json', { eager: true })
const IDS = ['classic-strip', 'grid-2x2', 'strip-1x3', 'hero-and-three', 'oval-lace-card', 'magazine-3x3']

describe('base frames pass validation', () => {
  it('has the 6 frames', () => {
    expect(Object.values(files).map((m) => m.default.id)).toEqual(IDS)
  })

  it.each(Object.entries(files))('%s is valid with caption, date, 2+ colorways', (_path, { default: f }) => {
    expect(validateFrame(f)).toEqual([])
    expect(f.colorways.length).toBeGreaterThanOrEqual(2)
    expect(f.fields?.some((x) => x.id === 'caption')).toBe(true)
    expect(f.texts.some((t) => t.content.includes('{date}'))).toBe(true)
  })

  it.each(Object.entries(files))('%s: texts with a field have maxWidth', (_path, { default: f }) => {
    const bad = f.texts.filter((t) => t.content.includes('{field:') && !t.maxWidth).map((t) => t.content)
    expect(bad).toEqual([])
  })
})
