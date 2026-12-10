import { expect, test } from 'vitest'
import { cleanMask, hasPerson, smoothAlpha } from './mask-cleanup'

const W = 40
const H = 40

/** Blank mask with filled rectangles (value 255, or `value`). */
function draw(rects: [x: number, y: number, w: number, h: number, value?: number][]): Uint8Array {
  const data = new Uint8Array(W * H)
  for (const [x, y, w, h, value = 255] of rects) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data[j * W + i] = value
  return data
}
const at = (m: Uint8Array, x: number, y: number) => m[y * W + x]

test('keeps main person, drops small blobs', () => {
  // person 20x30 = 600 px (37% of 1600); blob 3x3 = 9 px (0.6%)
  const out = cleanMask(draw([[10, 5, 20, 30], [1, 1, 3, 3]]), W, H)
  expect(at(out, 20, 20)).toBe(255)
  expect(at(out, 2, 2)).toBe(0)
})

test('keeps a second region over 2 percent of the area', () => {
  // second region 6x6 = 36 px = 2.25%
  const out = cleanMask(draw([[10, 5, 20, 30], [1, 1, 6, 6]]), W, H)
  expect(at(out, 3, 3)).toBe(255)
})

test('gates soft alpha instead of hardening edges', () => {
  const out = cleanMask(draw([[10, 5, 20, 30], [9, 5, 1, 30, 100]]), W, H) // soft rim of value 100 next to the person
  expect(at(out, 9, 20)).toBe(100)
})

test('keeps an enclosed background gap open', () => {
  // person with a 3x3 gap (0.6% of the area, raw alpha 0) enclosed on all sides, like the space inside an arm loop
  const out = cleanMask(draw([[10, 5, 20, 30], [18, 18, 3, 3, 0]]), W, H)
  expect(at(out, 19, 19)).toBe(0)
})

test('keeps a large gap that touches the border open', () => {
  const out = cleanMask(draw([[10, 5, 5, 30], [25, 5, 5, 30]]), W, H) // two bars: the gap between them is open to the top
  expect(at(out, 20, 10)).toBe(0)
})

test('smoothing blends still pixels and follows motion', () => {
  const prev = Uint8Array.of(100, 100)
  const next = Uint8Array.of(120, 250) // small change, big change
  const out = smoothAlpha(prev, next)
  expect(out[0]).toBe(110)
  expect(out[1]).toBe(250)
})

test.each([
  ['an empty mask', draw([]), false],
  ['faint noise only', draw([[0, 0, 40, 40, 100]]), false],
  ['a sliver under 1.5 percent', draw([[0, 0, 4, 5]]), false], // 20 of 1600 px = 1.25%
  ['a person over 1.5 percent', draw([[10, 5, 20, 30]]), true],
])('hasPerson: %s', (_name, data, expected) => {
  expect(hasPerson({ data, width: W, height: H })).toBe(expected)
})
