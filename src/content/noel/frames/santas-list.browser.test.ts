import { expect, it } from 'vitest'
import type { FrameDef, FramePaintInfo } from '../../../contracts'
import { resolveText } from '../../../frames/compose'
import frameJson from './02-santas-list/frame.json'
import painter, { LIST_BOXES } from './02-santas-list/paint'

const frame = frameJson as FrameDef

function paint(values: Record<string, string>, date = new Date(2026, 11, 9)) {
  const canvas = document.createElement('canvas')
  canvas.width = frame.width
  canvas.height = frame.height
  const ctx = canvas.getContext('2d')!
  const drawn: string[] = []
  const fillText = ctx.fillText.bind(ctx)
  ctx.fillText = (text: string, ...rest: [number, number]) => (drawn.push(text), fillText(text, ...rest))
  const info: FramePaintInfo = { size: { width: frame.width, height: frame.height }, slots: frame.slots, colors: frame.colorways[0].colors, values, date }
  painter.paintBackground!(ctx, info)
  painter.paintOverlay!(ctx, info)
  return { ctx, drawn }
}

/** Dark pixels inside a check box, ignoring its 4px outline. */
function inkInside(ctx: CanvasRenderingContext2D, b: { x: number; y: number; size: number }) {
  const { data } = ctx.getImageData(b.x + 6, b.y + 6, b.size - 12, b.size - 12)
  let n = 0
  for (let i = 0; i < data.length; i += 4) if (data[i] < 100) n++
  return n
}

it('santas list draws name tick and postmark date', () => {
  expect(resolveText(frame.texts[1].content, { name: 'Linh' }, new Date())).toBe('NAME: Linh')

  const nice = paint({ list: 'NICE' })
  expect(inkInside(nice.ctx, LIST_BOXES.NICE)).toBeGreaterThan(20)
  expect(inkInside(nice.ctx, LIST_BOXES.NAUGHTY)).toBe(0)

  const naughty = paint({ list: 'NAUGHTY' })
  expect(inkInside(naughty.ctx, LIST_BOXES.NAUGHTY)).toBeGreaterThan(20)
  expect(inkInside(naughty.ctx, LIST_BOXES.NICE)).toBe(0)

  expect(naughty.drawn).toContain('DEC 09')
  expect(naughty.drawn).toContain('2026')
})
