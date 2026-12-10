import type { CropRect, PersonMask, Size } from '../contracts'
import { createFailureMemory, pickModel, type ModelChoice } from './longpipe-models'
import { smoothAlpha } from './mask-cleanup'
import type { LoadedPersonSegmenter, SegmenterVariant } from './person-segmenter'
import { createRunGate } from './run-gate'
import type { WorkerReply, WorkerRequest } from './longpipe-worker'

type Source = HTMLVideoElement | ImageBitmap | HTMLCanvasElement

/** Same test as the capture screen's early-load skip: a small touch screen. */
const isPhone = () => navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 500

/**
 * Longpipe matting through onnxruntime-web, run in a worker so inference never blocks the page.
 * Rejects when the worker or the first model cannot start, so the caller can fall back to MediaPipe.
 */
export async function createLongpipeSegmenter(variant: SegmenterVariant, onClose: () => void): Promise<LoadedPersonSegmenter> {
  const start = performance.now()
  const worker = new Worker(new URL('./longpipe-worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, { resolve: (data?: Uint8Array) => void; reject: (error: Error) => void }>()
  let nextId = 0
  const rejectAll = (error: Error) => {
    pending.forEach((p) => p.reject(error))
    pending.clear()
  }
  worker.onmessage = ({ data: reply }: MessageEvent<WorkerReply>) => {
    const call = pending.get(reply.id)
    pending.delete(reply.id)
    if ('error' in reply) call?.reject(new Error(reply.error))
    else call?.resolve(reply.data)
  }
  worker.onerror = (event) => rejectAll(new Error(event.message || 'segmentation worker failed'))
  const call = (message: DistributiveOmit<WorkerRequest, 'id'>, transfer: Transferable[] = []) =>
    new Promise<Uint8Array | undefined>((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      worker.postMessage({ ...message, id }, transfer)
    })

  const failures = createFailureMemory()
  const loads = new Map<string, Promise<unknown>>()
  const loaded = new Set<string>()
  const loadModel = (model: ModelChoice) => {
    let load = loads.get(model.name)
    if (!load) {
      if (failures.recently(model.name)) return Promise.reject(new Error(`model ${model.name} failed to load a moment ago`))
      load = call({ type: 'load', name: model.name, url: model.url })
      loads.set(model.name, load)
      load.then(
        () => loaded.add(model.name),
        () => (loads.delete(model.name), failures.record(model.name)),
      )
    }
    return load
  }
  const phone = isPhone()
  try {
    // Fail here, not on the first frame, so the caller can fall back to MediaPipe.
    await loadModel(pickModel(phone ? { width: 1, height: 2 } : { width: 2, height: 1 }))
  } catch (error) {
    worker.terminate()
    throw error
  }

  let closed = false
  let running = false
  let latest: PersonMask | null = null
  let latestModel = ''
  const gate = createRunGate()

  const sourceSize = (source: Source): Size =>
    source instanceof HTMLVideoElement ? { width: source.videoWidth, height: source.videoHeight } : { width: source.width, height: source.height }
  /** The part of the source the model sees: the zoom region, or the whole frame. */
  const regionOf = (source: Source, region?: CropRect): CropRect => region ?? { x: 0, y: 0, ...sourceSize(source) }
  /** The region stretched to the model input. The mask keeps the source's uv, so the stretch cancels out. */
  const infer = async (source: Source, region: CropRect, model: ModelChoice): Promise<PersonMask> => {
    const bitmap = await createImageBitmap(source, Math.round(region.x), Math.round(region.y), Math.max(1, Math.round(region.width)), Math.max(1, Math.round(region.height)), {
      resizeWidth: model.width,
      resizeHeight: model.height,
      resizeQuality: 'medium',
    })
    const data = await call({ type: 'run', name: model.name, bitmap, width: model.width, height: model.height }, [bitmap])
    return { data: data!, width: model.width, height: model.height }
  }
  const fail = (error: unknown) => {
    segmenter.lastError = error instanceof Error ? error.message : String(error)
  }

  const segmenter: LoadedPersonSegmenter = {
    backend: 'longpipe',
    variant,
    delegate: 'cpu',
    loadMs: performance.now() - start,
    lastError: null,
    /** One frame at a time: starts a run when idle and returns the newest finished mask (null until the first, and after the frame changes orientation). */
    segment(source, _timestampMs, region) {
      if (closed) return null
      const frame = regionOf(source, region)
      if (!(frame.width >= 1 && frame.height >= 1)) return latest
      const model = pickModel(frame)
      if (latestModel !== model.name) latest = null // made for the other orientation: do not draw it
      if (!running) {
        if (!loaded.has(model.name)) void loadModel(model).catch(fail)
        else if (gate.tryStart()) {
          running = true
          infer(source, frame, model)
            .then((mask) => {
              const prev = latest
              latest = prev && latestModel === model.name ? { ...mask, data: smoothAlpha(prev.data, mask.data) } : mask
              latestModel = model.name
            })
            .catch(fail)
            .finally(() => (running = false))
        }
      }
      return latest
    },
    async segmentStill(source, region, options) {
      const frame = regionOf(source, region)
      if (closed || !(frame.width >= 1 && frame.height >= 1)) return null
      const model = pickModel(frame, { still: !options?.fast })
      const resume = gate.pause() // the still gets the worker to itself
      try {
        await loadModel(model)
        return await infer(source, frame, model)
      } catch (error) {
        fail(error)
        return null
      } finally {
        resume()
      }
    },
    pause: () => gate.pause(),
    prepareStill(frame) {
      if (!closed) void loadModel(pickModel(frame, { still: true })).catch(fail)
    },
    close() {
      if (closed) return
      closed = true
      onClose()
      rejectAll(new Error('segmenter closed'))
      worker.terminate()
    },
  }
  return segmenter
}

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never
