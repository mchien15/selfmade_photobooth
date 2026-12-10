import type { Size } from '../contracts'

export interface ModelChoice {
  name: string
  url: string
  /** Fixed model input size (manifest of the Longpipe release). */
  width: number
  height: number
}

const SHAPES = {
  'small-landscape': [384, 224],
  'small-portrait': [224, 384],
  'medium-landscape': [512, 320],
  'medium-portrait': [320, 512],
} as const

/**
 * Portrait model for a taller-than-wide frame, landscape otherwise. Live preview uses small (43 fps on wasm, medium 24);
 * stills use medium for finer hair.
 */
export function pickModel(frame: Size, options: { still?: boolean } = {}): ModelChoice {
  const orientation = frame.height > frame.width ? 'portrait' : 'landscape'
  const name = `${options.still ? 'medium' : 'small'}-${orientation}` as keyof typeof SHAPES
  const [width, height] = SHAPES[name]
  return { name, url: `/models/longpipe/${name}.onnx`, width, height }
}

/** Remembers which models failed to load, so a missing file is not requested again on every frame. */
export function createFailureMemory(now: () => number = () => performance.now(), forMs = 10_000) {
  const failedAt = new Map<string, number>()
  return {
    record: (name: string) => void failedAt.set(name, now()),
    recently: (name: string) => name !== '' && now() - (failedAt.get(name) ?? -Infinity) < forMs,
  }
}

/** Whether a mask has the frame's orientation: a landscape mask must not be drawn on a portrait frame. */
export const maskMatchesFrame = (mask: Size, frame: Size) => mask.height > mask.width === frame.height > frame.width

const CACHE_NAME = 'longpipe-models-v1'

/** Model bytes from the Cache API, fetched from our own origin once. Without the Cache API it just fetches. */
export async function fetchModel(url: string, timeoutMs = 30_000): Promise<ArrayBuffer> {
  const cache = typeof caches === 'undefined' ? null : await caches.open(CACHE_NAME).catch(() => null)
  const hit = await cache?.match(url)
  if (hit) return hit.arrayBuffer()
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) }) // a stalled download must end, not hang its caller
  if (!response.ok) throw new Error(`model ${url}: HTTP ${response.status}`)
  await cache?.put(url, response.clone()).catch(() => undefined) // a full quota must not fail the load
  return response.arrayBuffer()
}

// Same file onnxruntime loads, so the bundler gives both the same hashed URL (the package does not export it by name).
const wasmUrl = new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url).href
let prefetched = false
export const resetPrefetch = () => void (prefetched = false)

/** Warms the caches at idle so choosing a backdrop does not wait on 18 MB: the runtime (HTTP cache) and the small model (Cache API). Once; not on Save-Data. */
export async function prefetchSegmentation(): Promise<void> {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (prefetched || connection?.saveData) return
  prefetched = true
  await new Promise<void>((resolve) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => resolve()) : setTimeout(resolve, 1000)))
  const phone = navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 500
  const model = pickModel(phone ? { width: 1, height: 2 } : { width: 2, height: 1 })
  await Promise.all([
    fetch(wasmUrl, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()),
    fetchModel(model.url), // goes through the Cache API; the model is fetched at default priority
  ]).catch(() => undefined) // best effort: the real load retries
}
