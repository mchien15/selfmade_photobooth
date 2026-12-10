import { NO_BACKDROP, type BackdropDef, type Ctx2D, type FrameSlot, type LoadedFrame, type PresetId } from '../contracts'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { composeFrame } from '../frames/compose'
import { shotCount } from '../frames/frames'
import { keyedCache } from '../lib/keyed-cache'
import { createPipeline } from '../pipeline/create-pipeline'
import { colorPresets } from '../pipeline/presets'
import { createDefaultSettings } from '../session/capture-session'
import type { Option } from './option-list'

/** Drawn at about 2x the card width, so cards stay sharp on retina screens. */
const THUMB_WIDTH = 240

/** One solid warm grey for every paper: reads as a blank photo on light and dark frames. */
export const drawEmptySlot = (ctx: Ctx2D, slot: FrameSlot) => {
  ctx.fillStyle = '#d9d6cf'
  ctx.fillRect(slot.x, slot.y, slot.width, slot.height)
}

// One draw at a time, with a break in between, so the live preview never stalls (Safari has no requestIdleCallback).
let queue: Promise<unknown> = Promise.resolve()
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job)
  queue = run.then(() => new Promise((r) => setTimeout(r)), () => undefined)
  return run
}

async function toUrl(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
  canvas.width = 0 // free canvas memory now: iOS has a small budget
  if (!blob) throw new Error('thumbnail: canvas.toBlob returned null')
  return URL.createObjectURL(blob)
}

const frameUrls = keyedCache<string>()
/** The frame drawn with no shots: slots are visibly empty. Blob URL, cached. */
export const frameThumbnail = (frame: LoadedFrame, colorwayId = frame.colorways[0].id) =>
  frameUrls(`${frame.id}:${colorwayId}`, () =>
    enqueue(async () =>
      toUrl(await composeFrame({ frame, shots: [], settings: { ...createDefaultSettings(), colorwayId }, date: new Date(), backdrop: null, size: { width: THUMB_WIDTH, height: 0 }, emptySlot: drawEmptySlot })),
    ),
  )

/** "Your real room": the sample person in front of a plain, softly lit wall (radial gradients, since Safari lacks canvas blur). */
function drawRoom(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const wall = ctx.createRadialGradient(w * 0.35, h * 0.3, 0, w * 0.5, h * 0.5, w * 0.85)
  wall.addColorStop(0, '#efe6d9')
  wall.addColorStop(1, '#cdbfae')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, w, h)
  drawPerson(ctx, w, h)
}

const backdropUrls = keyedCache<string>()
/** Null = the real room: the sample person on a plain wall. */
export const backdropThumbnail = (backdrop: BackdropDef | null) =>
  backdropUrls(backdrop?.id ?? NO_BACKDROP, () =>
    enqueue(async () => {
      const size = { width: THUMB_WIDTH, height: THUMB_WIDTH }
      const painted = await paintBackdrop(backdrop, size)
      const copy = document.createElement('canvas') // the painted canvas is shared: never free it
      copy.width = size.width
      copy.height = size.height
      const ctx = copy.getContext('2d')!
      if (painted) ctx.drawImage(painted, 0, 0)
      else drawRoom(ctx, size.width, size.height)
      return toUrl(copy)
    }),
  )

/** Shoulders, head and lips as flat shapes: the sample person shared by the colour previews and the "real room" card. */
function drawPerson(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#6a5a52'
  ctx.beginPath()
  ctx.ellipse(w / 2, h * 1.02, w * 0.3, h * 0.38, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e0ac94'
  ctx.beginPath()
  ctx.ellipse(w / 2, h * 0.42, w * 0.17, h * 0.27, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c4455a'
  ctx.beginPath()
  ctx.ellipse(w / 2, h * 0.55, w * 0.06, h * 0.025, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** Flat blocks with tones the presets treat differently: skin, lips, sky, foliage, a grey ramp. */
function samplePhoto(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = THUMB_WIDTH
  c.height = Math.round((THUMB_WIDTH * 5) / 4)
  const ctx = c.getContext('2d')!
  const { width: w, height: h } = c
  ctx.fillStyle = '#9ec3dc'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#5f8a4f'
  ctx.fillRect(0, h * 0.7, w, h * 0.3)
  drawPerson(ctx, w, h)
  for (let i = 0; i < 8; i++) {
    const v = Math.round((i / 7) * 255)
    ctx.fillStyle = `rgb(${v} ${v} ${v})`
    ctx.fillRect((w / 8) * i, 0, w / 8, h * 0.1)
  }
  return c
}

const presetUrls = keyedCache<Record<string, string>>()
/** The same sample photo through one colour preset. All presets are drawn in one go, then the pipeline is released. */
export async function presetThumbnail(id: PresetId): Promise<string> {
  const urls = await presetUrls('all', () =>
    enqueue(async () => {
      const source = samplePhoto()
      const size = { width: source.width, height: source.height }
      const pipeline = createPipeline()
      try {
        const out: Record<string, string> = {}
        for (const { id: presetId } of colorPresets) {
          out[presetId] = await toUrl(
            pipeline.exportImage({ source, sourceSize: size, crop: { x: 0, y: 0, ...size }, mirror: false, presetId, smoothing: 0, personMask: null, backdrop: null }, size),
          )
        }
        return out
      } finally {
        pipeline.dispose()
        source.width = 0
      }
    }),
  )
  return urls[id]
}

export const frameOptions = (frames: LoadedFrame[]): Option[] =>
  frames.map((f) => ({ id: f.id, label: f.name, hint: `${shotCount(f)} lần chụp`, meta: `${shotCount(f)} tấm`, printAspect: f.width / f.height, thumb: () => frameThumbnail(f) }))

export const backdropOptions = (backdrops: BackdropDef[]): Option[] => [
  { id: NO_BACKDROP, label: 'Nền thật', thumb: () => backdropThumbnail(null) },
  ...backdrops.map((b) => ({ id: b.id, label: b.name, thumb: () => backdropThumbnail(b) })),
]

export const presetOptions = (): Option[] => colorPresets.map((p) => ({ id: p.id, label: p.name, thumb: () => presetThumbnail(p.id) }))
