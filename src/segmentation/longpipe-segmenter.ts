import type { CropRect, PersonMask, Size } from '../contracts'
import { cleanMask, smoothAlpha } from './mask-cleanup'
import { fetchModel, pickModel, type ModelChoice } from './longpipe-models'
import type { LoadedPersonSegmenter, SegmenterVariant } from './person-segmenter'

type Ort = typeof import('onnxruntime-web/wasm')
type Session = import('onnxruntime-web/wasm').InferenceSession
type Source = HTMLVideoElement | ImageBitmap | HTMLCanvasElement

/** Same test as the capture screen's early-load skip: a small touch screen. */
const isPhone = () => navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 500

// Plain wasm (the bundler hashes and serves the 14.8 MB file), one thread (threads need cross-origin isolation).
// The webgpu builds' wasm is over the 25 MiB asset limit.
async function loadOrt(): Promise<Ort> {
  const ort = await import('onnxruntime-web/wasm')
  ort.env.wasm.numThreads = 1
  return ort
}

const createSession = async (ort: Ort, model: ModelChoice): Promise<Session> =>
  ort.InferenceSession.create(new Uint8Array(await fetchModel(model.url)), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })

/** Longpipe matting through onnxruntime-web. Throws when onnxruntime cannot start, so the caller can fall back. */
export async function createLongpipeSegmenter(variant: SegmenterVariant, onClose: () => void): Promise<LoadedPersonSegmenter> {
  const start = performance.now()
  const phone = isPhone()
  const ort = await loadOrt()
  const sessions = new Map<string, Promise<Session>>()
  const sessionFor = (model: ModelChoice) => {
    let session = sessions.get(model.name)
    if (!session) {
      session = createSession(ort, model)
      sessions.set(model.name, session)
      session.catch(() => sessions.delete(model.name))
    }
    return session
  }
  // Fail here, not on the first frame, so the caller can fall back to MediaPipe.
  await sessionFor(pickModel(phone ? { width: 1, height: 2 } : { width: 2, height: 1 }))

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  let closed = false
  let running = false
  let latest: PersonMask | null = null
  let queue: Promise<unknown> = Promise.resolve()

  const sourceSize = (source: Source): Size =>
    source instanceof HTMLVideoElement ? { width: source.videoWidth, height: source.videoHeight } : { width: source.width, height: source.height }
  /** The part of the source the model sees: the zoom region, or the whole frame. */
  const regionOf = (source: Source, region?: CropRect): CropRect => region ?? { x: 0, y: 0, ...sourceSize(source) }

  /** The source stretched to the model input, as a 0..1 RGB tensor. The mask keeps the source's uv, so the stretch cancels out. */
  const toTensor = (source: Source, model: ModelChoice, region: CropRect) => {
    const { width, height } = model
    canvas.width = width
    canvas.height = height
    ctx.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, width, height)
    const rgba = ctx.getImageData(0, 0, width, height).data
    const plane = width * height
    const rgb = new Float32Array(3 * plane)
    for (let i = 0; i < plane; i++) {
      rgb[i] = rgba[i * 4] / 255
      rgb[plane + i] = rgba[i * 4 + 1] / 255
      rgb[2 * plane + i] = rgba[i * 4 + 2] / 255
    }
    return new ort.Tensor('float32', rgb, [1, 3, height, width])
  }

  const infer = async (session: Session, input: ReturnType<typeof toTensor>, model: ModelChoice): Promise<Uint8Array> => {
    const out = await session.run({ rgb: input })
    const alpha = out.alpha.data as Float32Array
    const data = new Uint8Array(alpha.length)
    for (let i = 0; i < data.length; i++) data[i] = Math.min(255, Math.max(0, alpha[i] * 255 + 0.5))
    return cleanMask(data, model.width, model.height)
  }

  const fail = (error: unknown) => {
    self.lastError = error instanceof Error ? error.message : String(error)
  }

  const self: LoadedPersonSegmenter = {
    backend: 'longpipe',
    variant,
    delegate: 'cpu',
    loadMs: performance.now() - start,
    lastError: null,
    /** One frame at a time: starts a run when idle and returns the newest finished mask (null until the first). */
    segment(source, _timestampMs, region) {
      if (closed) return null
      if (!running) {
        try {
          const frame = regionOf(source, region)
          if (frame.width && frame.height) {
            const model = pickModel(frame)
            const ready = sessions.get(model.name)
            if (!ready) void sessionFor(model).catch(fail) // first frame of the other orientation: load, use the next frame
            else {
              running = true
              const input = toTensor(source, model, frame)
              ready
                .then((session) => infer(session, input, model))
                .then((data) => {
                  const prev = latest
                  const sameSize = prev && prev.width === model.width && prev.height === model.height
                  latest = { data: sameSize ? smoothAlpha(prev.data, data) : data, width: model.width, height: model.height }
                })
                .catch(fail)
                .finally(() => (running = false))
            }
          }
        } catch (error) {
          fail(error)
        }
      }
      return latest
    },
    segmentStill(source, region) {
      const run = async (): Promise<PersonMask | null> => {
        const frame = regionOf(source, region)
        if (closed || !frame.width || !frame.height) return null
        const model = pickModel(frame, { still: true })
        const session = await sessionFor(model)
        const data = await infer(session, toTensor(source, model, frame), model)
        if (phone) {
          // Phones keep little memory: drop the 13 MB model until the next shot.
          sessions.delete(model.name)
          void session.release()
        }
        return { data, width: model.width, height: model.height }
      }
      const result = queue.then(run, run).catch((error) => (fail(error), null))
      queue = result
      return result
    },
    close() {
      if (closed) return
      closed = true
      onClose()
      canvas.width = 0
      for (const session of sessions.values()) void session.then((s) => s.release(), () => undefined)
      sessions.clear()
    },
  }
  return self
}
