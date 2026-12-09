import { NO_BACKDROP, type BackdropDef, type CapturedShot, type Ctx2D, type FrameDef, type FrameSlot, type FrameText, type ImagePipeline, type LoadedFrame, type SessionSettings, type Size } from '../contracts'
import { paintBackdrop } from '../backdrops/paint-backdrop'
import { loadAppFonts } from '../content/fonts'
import { coverCrop } from '../lib/crop'
import { drawParticleSnapshot } from '../particles/particle-field'
import { drawStickers } from '../stickers/draw-stickers'
import { fitOutputSize } from './export'

const decoded = new Map<string, Promise<HTMLImageElement | null>>()

/** One decode per URL for the whole session; a failed image becomes null so the painter just skips it. */
function decodeImage(url: string): Promise<HTMLImageElement | null> {
  let p = decoded.get(url)
  if (!p) {
    const img = new Image()
    img.src = url
    p = img.decode().then(() => img, () => null)
    decoded.set(url, p)
  }
  return p
}

async function loadPainterImages(urls: Record<string, string> | undefined): Promise<Record<string, CanvasImageSource> | undefined> {
  if (!urls) return undefined
  const entries = await Promise.all(Object.entries(urls).map(async ([name, url]) => [name, await decodeImage(url)] as const))
  return Object.fromEntries(entries.filter((e): e is [string, HTMLImageElement] => e[1] !== null))
}

export interface ComposeInput {
  frame: LoadedFrame
  shots: CapturedShot[]
  /** The colorway comes from settings.colorwayId. */
  settings: SessionSettings
  /** Needed only when `shots` is not empty. */
  pipeline?: ImagePipeline
  date: Date
  /** Backdrop of settings.backdropId; null or NO_BACKDROP = real room. */
  backdrop: BackdropDef | null
  /** Output size (by width); default and maximum come from the frame size and canvas limits. */
  size?: Size
  /** Draws a slot that has no shot, already clipped to the slot shape (frame pixels). */
  emptySlot?: (ctx: Ctx2D, slot: FrameSlot) => void
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Field values as printed: NFC, cut to maxLength (default 40), defaultValue when empty. */
export function resolveValues(frame: FrameDef, raw: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    (frame.fields ?? []).map((f) => [f.id, (raw[f.id] ?? '').normalize('NFC').trim().slice(0, f.maxLength ?? 40) || f.defaultValue]),
  )
}

export const resolveText = (content: string, values: Record<string, string>, date: Date) =>
  content
    .replace('{date}', `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`)
    .replace(/\{field:([^}]+)\}/g, (_, id) => values[id] ?? '')

function clipSlot(ctx: Ctx2D, slot: FrameSlot) {
  ctx.beginPath()
  if (slot.shape === 'oval') ctx.ellipse(slot.x + slot.width / 2, slot.y + slot.height / 2, slot.width / 2, slot.height / 2, 0, 0, Math.PI * 2)
  else ctx.roundRect(slot.x, slot.y, slot.width, slot.height, slot.radius ?? 0)
  ctx.clip()
}

/** One shot with the session look (colour, backdrop, back particles) at `px`; the caller frees the canvas. Shared by the strip and the single-photo export. */
export async function renderShotPhoto(shot: CapturedShot, px: Size, aspect: number, { settings, pipeline, backdrop }: Pick<ComposeInput, 'settings' | 'pipeline' | 'backdrop'>): Promise<HTMLCanvasElement> {
  const cached = backdrop && backdrop.id !== NO_BACKDROP ? await paintBackdrop(backdrop, px) : null
  // paintBackdrop's canvas is cached and shared with the preview: draw on a copy.
  let layer: HTMLCanvasElement | null = null
  if (cached) {
    layer = document.createElement('canvas')
    layer.width = px.width
    layer.height = px.height
    const lctx = layer.getContext('2d')!
    lctx.drawImage(cached, 0, 0)
    if (shot.particles) drawParticleSnapshot(lctx, px, shot.particles, 'back')
  }
  const source = { width: shot.image.width, height: shot.image.height }
  const photo = pipeline!.exportImage(
    {
      source: shot.image, sourceSize: source, crop: coverCrop(source, aspect), mirror: shot.mirror,
      presetId: settings.presetId, smoothing: settings.smoothing, personMask: shot.mask, backdrop: layer, glow: settings.glow,
    },
    px,
  )
  if (layer) layer.width = 0 // release the pixels now: iOS has a small canvas memory budget
  return photo
}

async function drawSlot(ctx: Ctx2D, slot: FrameSlot, shot: CapturedShot, k: number, input: ComposeInput) {
  const px: Size = { width: Math.round(slot.width * k), height: Math.round(slot.height * k) }
  const photo = await renderShotPhoto(shot, px, slot.width / slot.height, input)
  ctx.save()
  clipSlot(ctx, slot)
  ctx.drawImage(photo, slot.x, slot.y, slot.width, slot.height)
  photo.width = 0 // exportImage's canvas is never reused: free it now
  if (shot.particles) {
    ctx.translate(slot.x, slot.y)
    drawParticleSnapshot(ctx, { width: slot.width, height: slot.height }, shot.particles, 'front')
  }
  ctx.restore()
}

async function drawText(ctx: Ctx2D, t: FrameText, colors: Record<string, string>, values: Record<string, string>, date: Date) {
  const content = resolveText(t.content, values, date)
  const font = (size: number) => `${t.weight ?? 400} ${size}px "${t.font}"`
  await document.fonts.load(font(t.size), content).catch(() => {}) // failed download: draw with the fallback font
  ctx.save()
  ctx.font = font(t.size)
  const width = ctx.measureText(content).width
  if (t.maxWidth && width > t.maxWidth) ctx.font = font((t.size * t.maxWidth) / width)
  ctx.fillStyle = colors[t.colorKey]
  ctx.textAlign = t.align
  ctx.textBaseline = 'middle'
  ctx.translate(t.x, t.y)
  ctx.rotate(((t.rotation ?? 0) * Math.PI) / 180)
  ctx.fillText(content, 0, 0)
  ctx.restore()
}

/** Draws the sheet in RENDER_ORDER steps 5-9 (steps 1-4 happen per slot). Painters and texts use frame pixels; ctx is scaled to the output. */
export async function composeFrame(input: ComposeInput): Promise<HTMLCanvasElement> {
  const { frame, shots, settings, date } = input
  const out = fitOutputSize(frame, input.size)
  const canvas = document.createElement('canvas')
  canvas.width = out.width
  canvas.height = out.height
  const ctx = canvas.getContext('2d')!
  const k = out.width / frame.width
  ctx.fillStyle = '#fff' // JPEG turns transparent pixels black
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.scale(k, k)

  await loadAppFonts()
  const colors = (frame.colorways.find((c) => c.id === settings.colorwayId) ?? frame.colorways[0]).colors
  const values = resolveValues(frame, settings.fieldValues)
  const info = { size: { width: frame.width, height: frame.height }, slots: frame.slots, colors, values, date, images: await loadPainterImages(frame.imageUrls) }

  if (frame.backgroundUrl) {
    const img = new Image()
    img.src = frame.backgroundUrl
    await img.decode()
    ctx.drawImage(img, 0, 0, frame.width, frame.height)
  }
  frame.painter.paintBackground?.(ctx, info)
  for (const [i, slot] of frame.slots.entries()) {
    const shot = shots.find((s) => s.shotIndex === (slot.shotIndex ?? i))
    if (shot) await drawSlot(ctx, slot, shot, k, input)
    else if (input.emptySlot) {
      ctx.save()
      clipSlot(ctx, slot)
      input.emptySlot(ctx, slot)
      ctx.restore()
    }
  }
  frame.painter.paintOverlay?.(ctx, info)
  for (const t of frame.texts) await drawText(ctx, t, colors, values, date)
  await drawStickers(ctx, { width: frame.width, height: frame.height }, settings.stickers)
  return canvas
}
