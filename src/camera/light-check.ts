import type { CropRect, PersonMask } from '../contracts'

export type LightHint = 'dark' | 'backlit'

/** Mean luma (0-1) under which a face reads as underexposed: about 64 of 255. */
const DARK_PERSON = 0.25
/** Background brighter than the person by this much (0-1 luma) means a window or lamp behind them. */
const BACKLIT_GAP = 0.3
/** The condition must hold this long before the hint shows, so a passing shadow does not flash it. */
const HOLD_MS = 1000
/** Pixels of a mask class needed before its mean counts: a sliver is noise. */
const MIN_AREA = 0.02

/** The dark-room hint only offers the flash while it is off. */
export function lightHintText(hint: LightHint, flashOn: boolean): string {
  if (hint === 'backlit') return 'Đèn đang ở sau lưng, quay mặt về phía sáng'
  return flashOn ? 'Phòng hơi tối, thêm đèn hoặc quay mặt về phía sáng' : 'Phòng hơi tối, bật đèn flash hoặc thêm đèn'
}

/** `person` is the mean luma of the person (the whole frame when no backdrop is on), `background` the mean outside the mask or null. */
export function decideLightHint({ person, background }: { person: number; background: number | null }): LightHint | null {
  if (background !== null && background - person > BACKLIT_GAP) return 'backlit'
  return person < DARK_PERSON ? 'dark' : null
}

export interface HoldState {
  candidate: LightHint | null
  since: number
  shown: LightHint | null
}

/** Shows `hint` once it has held for HOLD_MS; hides it the moment it clears. */
export function holdHint(prev: HoldState | undefined, hint: LightHint | null, now: number): HoldState {
  const since = prev && prev.candidate === hint ? prev.since : now
  return { candidate: hint, since, shown: hint && now - since >= HOLD_MS ? hint : null }
}

const SAMPLE_WIDTH = 32
let scratch: HTMLCanvasElement | null = null

/** Mean luma and per-pixel luma of `region` of `source`, on a tiny canvas. */
function sampleLuma(source: HTMLVideoElement, region: CropRect): { luma: Float32Array; width: number; height: number } | null {
  if (!source.videoWidth) return null
  scratch ??= document.createElement('canvas')
  const width = SAMPLE_WIDTH
  const height = Math.max(1, Math.round((width * region.height) / region.width))
  scratch.width = width
  scratch.height = height
  const ctx = scratch.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, width, height)
  const { data } = ctx.getImageData(0, 0, width, height)
  const luma = new Float32Array(width * height)
  for (let i = 0; i < luma.length; i++) luma[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255
  return { luma, width, height }
}

/** Mean luma (0-1) of the region, or null when the video has no frame. */
export function frameBrightness(video: HTMLVideoElement, region: CropRect): number | null {
  const s = sampleLuma(video, region)
  if (!s) return null
  return s.luma.reduce((a, b) => a + b, 0) / s.luma.length
}

/** Person and background brightness. `mask` covers `region`; without one the whole region counts as the person. */
export function measureLight(video: HTMLVideoElement, region: CropRect, mask: PersonMask | null): { person: number; background: number | null } | null {
  const s = sampleLuma(video, region)
  if (!s) return null
  let personSum = 0, personN = 0, backSum = 0, backN = 0
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      const v = s.luma[y * s.width + x]
      const m = mask ? mask.data[Math.min(mask.height - 1, Math.floor((y / s.height) * mask.height)) * mask.width + Math.min(mask.width - 1, Math.floor((x / s.width) * mask.width))] : 255
      if (m >= 128) (personSum += v, personN++)
      else (backSum += v, backN++)
    }
  }
  const total = s.luma.length
  if (!mask || personN < total * MIN_AREA) return { person: (personSum + backSum) / total, background: null }
  return { person: personSum / personN, background: backN >= total * MIN_AREA ? backSum / backN : null }
}
