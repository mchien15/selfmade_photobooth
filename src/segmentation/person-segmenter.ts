import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import type { PersonMask, PersonSegmenter } from '../contracts'

export type SegmenterVariant = 'landscape' | 'square'

export interface LoadedPersonSegmenter extends PersonSegmenter {
  variant: SegmenterVariant
  delegate: 'gpu' | 'cpu'
  /** Wasm + model load time. */
  loadMs: number
  /** Last segment() error, if any (segment returns null then). */
  lastError: string | null
}

const MODELS: Record<SegmenterVariant, string> = {
  landscape: '/models/selfie_segmenter_landscape.tflite',
  square: '/models/selfie_segmenter.tflite',
}

/** Sources are shrunk to this width before segmenting: the model input is 256 px wide anyway. */
const MAX_WIDTH = 256

const loading = new Map<SegmenterVariant, Promise<LoadedPersonSegmenter>>()

/** Loads wasm and model from our own origin. Concurrent calls share one segmenter; close() lets the next call reload. */
export function createPersonSegmenter(options: { variant?: SegmenterVariant } = {}): Promise<LoadedPersonSegmenter> {
  const variant = options.variant ?? 'landscape'
  let promise = loading.get(variant)
  if (!promise) {
    promise = load(variant)
    loading.set(variant, promise)
    promise.catch(() => loading.delete(variant))
  }
  return promise
}

async function load(variant: SegmenterVariant): Promise<LoadedPersonSegmenter> {
  const start = performance.now()
  const fileset = await FilesetResolver.forVisionTasks('/mediapipe')
  const create = (delegate: 'GPU' | 'CPU') =>
    ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODELS[variant], delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    })
  let native: ImageSegmenter
  let delegate: 'gpu' | 'cpu' = 'gpu'
  try {
    native = await create('GPU')
  } catch {
    delegate = 'cpu'
    native = await create('CPU')
  }
  // selfie_segmenter labels are ["background", "person"]; fall back to the last mask.
  const personIndex = Math.max(0, native.getLabels().indexOf('person'))
  let lastTimestamp = -1
  let closed = false
  const small = document.createElement('canvas')
  const smallCtx = small.getContext('2d')!

  const self: LoadedPersonSegmenter = {
    variant,
    delegate,
    loadMs: performance.now() - start,
    lastError: null,
    segment(source, timestampMs, region) {
      if (closed) return null
      // VIDEO mode throws on equal or backward timestamps (e.g. uploaded photos between video frames).
      lastTimestamp = Math.max(timestampMs, lastTimestamp + 1)
      try {
        const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.width
        const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.height
        if (!sw || !sh) return null
        const r = region ?? { x: 0, y: 0, width: sw, height: sh }
        // Reused canvas, same aspect as the source: a small mask means little garbage per frame.
        small.width = Math.min(MAX_WIDTH, Math.round(r.width))
        small.height = Math.max(1, Math.round((small.width * r.height) / r.width))
        smallCtx.drawImage(source, r.x, r.y, r.width, r.height, 0, 0, small.width, small.height)
        const result = native.segmentForVideo(small, lastTimestamp)
        try {
          const mask = result.confidenceMasks?.[Math.min(personIndex, result.confidenceMasks.length - 1)]
          if (!mask) return null
          const probability = mask.getAsFloat32Array()
          const data = new Uint8Array(probability.length)
          for (let i = 0; i < data.length; i++) data[i] = probability[i] * 255 + 0.5
          const person: PersonMask = { data, width: mask.width, height: mask.height }
          return person
        } finally {
          result.close()
        }
      } catch (error) {
        self.lastError = error instanceof Error ? error.message : String(error)
        return null
      }
    },
    close() {
      if (closed) return
      closed = true
      loading.delete(variant)
      small.width = 0
      native.close()
    },
  }
  return self
}
