// Stub, owned by Phase 05: white sheet plus the captured shots, no frame art, text or stickers.
import type { CapturedShot, ImagePipeline, SessionSettings, Size } from '../contracts'
import { coverCrop } from '../lib/crop'
import type { LoadedFrame } from './frames'

export interface ComposeInput {
  frame: LoadedFrame
  shots: CapturedShot[]
  settings: SessionSettings
  pipeline: ImagePipeline
  date: Date
  size?: Size
}

// Colorway comes from settings.colorwayId.
export async function composeFrame({ frame, shots, size }: ComposeInput): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = size?.width ?? frame.width
  canvas.height = size?.height ?? frame.height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const k = canvas.width / frame.width
  frame.slots.forEach((slot, i) => {
    const shot = shots.find((s) => s.shotIndex === (slot.shotIndex ?? i))
    if (!shot) return
    const c = coverCrop({ width: shot.image.width, height: shot.image.height }, slot.width / slot.height)
    ctx.save()
    if (shot.mirror) {
      ctx.translate((slot.x * 2 + slot.width) * k, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(shot.image, c.x, c.y, c.width, c.height, slot.x * k, slot.y * k, slot.width * k, slot.height * k)
    ctx.restore()
  })
  return canvas
}
