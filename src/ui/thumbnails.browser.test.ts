import { expect, it } from 'vitest'
import type { BackdropDef, FrameDef } from '../contracts'
import { loadFrame } from '../frames/frames'
import frameJson from '../frames/test-frames/test-strip/frame.json'
import painter from '../frames/test-frames/test-strip/paint'
import { backdropThumbnail, frameThumbnail, presetThumbnail } from './thumbnails'

const frame = loadFrame({ json: frameJson as FrameDef, painter })!

async function pixels(url: string) {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  return { width: c.width, height: c.height, at: (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3) }
}

it('frame thumbnail shows empty slots and is cached', async () => {
  const url = await frameThumbnail(frame)
  expect(await frameThumbnail(frame)).toBe(url)
  const img = await pixels(url)
  const k = img.width / frame.width
  const slot = frame.slots[0]
  expect(img.at(Math.round((slot.x + slot.width / 2) * k), Math.round((slot.y + slot.height / 2) * k))).not.toEqual(img.at(1, 1))
})

it.each(['#f3e6d0', '#111111'])('empty slots are one neutral grey on paper %s', async (paper) => {
  const dark = { ...frame, id: `paper-${paper}`, colorways: [{ id: 'c', name: 'c', colors: { ...frame.colorways[0].colors, paper } }] }
  const img = await pixels(await frameThumbnail(dark))
  const k = img.width / frame.width
  const slot = frame.slots[0]
  expect(img.at(Math.round((slot.x + slot.width / 2) * k), Math.round((slot.y + slot.height / 2) * k))).toEqual([0xd9, 0xd6, 0xcf])
})

it('backdrop thumbnail is painted', async () => {
  const red: BackdropDef = { id: 'red', name: 'Red', paint: (ctx, s) => { ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, s.width, s.height) } }
  expect((await pixels(await backdropThumbnail(red))).at(5, 5)).toEqual([255, 0, 0])
})

it('real-room thumbnail shows a person on a plain wall', async () => {
  const img = await pixels(await backdropThumbnail(null))
  expect(img.at(img.width / 2, img.height * 0.42)).not.toEqual(img.at(4, 4))
})

it('preset thumbnails run the same sample through each preset', async () => {
  const mono = await pixels(await presetThumbnail('classic-bw'))
  const warm = await pixels(await presetThumbnail('warm-film'))
  const [r, g, b] = mono.at(mono.width / 2, mono.height / 2)
  expect(r === g && g === b).toBe(true)
  expect(warm.at(warm.width / 2, warm.height / 2)).not.toEqual([r, g, b])
})
