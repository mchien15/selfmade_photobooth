import type { PersonMask, PersonSegmenter } from '../contracts'

export const FAST_STILL_WAIT_MS = 2500

/** Resolves null after ms, so a stalled model cannot hold a photo. */
const after = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms))

/**
 * Mask for one still, best first: the medium model within budgetMs, then the small model on the still itself
 * (already loaded for the preview), then the newest preview mask when it fits the photo. Null: nothing worked.
 */
export async function stillMask(segmenter: PersonSegmenter, image: ImageBitmap, { budgetMs, preview }: { budgetMs: number; preview: PersonMask | null }): Promise<PersonMask | null> {
  if (!segmenter.segmentStill) return segmenter.segment(image, performance.now()) ?? fitting(preview, image)
  const best = await Promise.race([segmenter.segmentStill(image), after(budgetMs)])
  if (best) return best
  const quick = await Promise.race([segmenter.segmentStill(image, undefined, { fast: true }), after(FAST_STILL_WAIT_MS)])
  return quick ?? fitting(preview, image)
}

const fitting = (mask: PersonMask | null, image: ImageBitmap) => (mask && mask.height > mask.width === image.height > image.width ? mask : null)
