import { expect, it } from 'vitest'
import type { FrameDef, FramePaintInfo, SessionSettings } from '../../../contracts'
import { composeFrame, resolveText } from '../../../frames/compose'
import { loadFrame } from '../../../frames/frames'
import creamJson from './00-cream-strip/frame.json'
import frameJson from './02-santas-list/frame.json'
import { drawTinted } from './draw'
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

it('every noel frame paints in every colorway', () => {
  const jsons = import.meta.glob<{ default: FrameDef }>('./*/frame.json', { eager: true })
  const painters = import.meta.glob<{ default: typeof painter }>('./*/paint.ts', { eager: true })
  for (const [path, { default: def }] of Object.entries(jsons)) {
    const p = painters[path.replace('frame.json', 'paint.ts')]?.default
    if (!p) continue // no painter: plain colour and text, drawn by compose (covered below)
    for (const cw of def.colorways) {
      const canvas = document.createElement('canvas')
      canvas.width = def.width
      canvas.height = def.height
      const ctx = canvas.getContext('2d')!
      const info: FramePaintInfo = { size: { width: def.width, height: def.height }, slots: def.slots, colors: cw.colors, values: { list: 'NICE' }, date: new Date(2026, 11, 24) }
      p.paintBackground?.(ctx, info)
      p.paintOverlay?.(ctx, info)
      const { data } = ctx.getImageData(0, 0, def.width, def.height)
      expect(new Set(Array.from({ length: 200 }, (_, i) => data[(i * 7919 * 4) % data.length])).size, `${def.id}/${cw.id} is blank`).toBeGreaterThan(1)
    }
  }
})

it('cream strip without a painter composes to a non-blank sheet', async () => {
  const loaded = loadFrame({ json: creamJson as FrameDef })!
  const settings = { frameId: loaded.id, colorwayId: loaded.colorways[0].id, backdropId: '', presetId: 'clear', smoothing: 0, mirror: false, countdownSeconds: 3, fieldValues: {}, snowEnabled: false, glow: false, stickers: [] } as SessionSettings
  const canvas = await composeFrame({ frame: loaded, shots: [], settings, date: new Date(2026, 11, 24), backdrop: null, size: { width: 300, height: 750 } })
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
  expect(new Set(Array.from({ length: 4000 }, (_, i) => data[(i * 7919 * 4) % data.length])).size).toBeGreaterThan(1)
})

it('tinted bow takes the tint hue and keeps transparency', () => {
  const bow = document.createElement('canvas')
  bow.width = bow.height = 20
  const b = bow.getContext('2d')!
  b.fillStyle = '#fff4e6'
  b.fillRect(0, 0, 10, 20) // left half opaque cream, right half transparent
  const out = document.createElement('canvas')
  out.width = out.height = 20
  const ctx = out.getContext('2d')!
  drawTinted(ctx, bow, 0, 0, 20, 20, '#7c1d27')
  const [r, g, bl, a] = ctx.getImageData(4, 10, 1, 1).data
  expect(a).toBe(255)
  expect(r).toBeGreaterThan(g + 40)
  expect(r).toBeGreaterThan(bl + 40)
  expect(ctx.getImageData(15, 10, 1, 1).data[3]).toBe(0)
  const plain = document.createElement('canvas')
  plain.width = plain.height = 20
  const p = plain.getContext('2d')!
  drawTinted(p, bow, 0, 0, 20, 20) // no tint: as is
  expect(Array.from(p.getImageData(4, 10, 1, 1).data)).toEqual([255, 244, 230, 255])
})
