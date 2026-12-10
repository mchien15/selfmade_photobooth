import type { PersonSegmenter } from '../contracts'
import { createLongpipeSegmenter } from './longpipe-segmenter'
import { createMediaPipeSegmenter } from './mediapipe-segmenter'

export type SegmenterVariant = 'landscape' | 'square'

export interface LoadedPersonSegmenter extends PersonSegmenter {
  /** Which engine runs: Longpipe matting on onnxruntime, or the MediaPipe fallback. */
  backend: 'longpipe' | 'mediapipe'
  /** MediaPipe model shape only; Longpipe picks its model per frame. */
  variant: SegmenterVariant
  delegate: 'gpu' | 'cpu'
  /** Wasm + model load time. */
  loadMs: number
  /** Last segment() error, if any (segment returns null then). */
  lastError: string | null
}

const loading = new Map<SegmenterVariant, Promise<LoadedPersonSegmenter>>()

/**
 * Loads from our own origin: Longpipe on onnxruntime, or MediaPipe when onnxruntime cannot start.
 * Concurrent calls share one segmenter; close() lets the next call reload.
 */
export function createPersonSegmenter(options: { variant?: SegmenterVariant } = {}): Promise<LoadedPersonSegmenter> {
  const variant = options.variant ?? 'landscape'
  let promise = loading.get(variant)
  if (!promise) {
    const onClose = () => loading.delete(variant)
    promise = createLongpipeSegmenter(variant, onClose).catch(() => createMediaPipeSegmenter(variant, onClose))
    loading.set(variant, promise)
    promise.catch(() => loading.delete(variant))
  }
  return promise
}
