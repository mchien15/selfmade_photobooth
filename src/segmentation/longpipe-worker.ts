/// <reference lib="webworker" />
// Runs onnxruntime off the main thread (the preview stays smooth on slow phones). `ort.env.wasm.proxy` breaks in the production build, so this is our own worker.
import * as ort from 'onnxruntime-web/wasm'
import { fetchModel } from './longpipe-models'
import { cleanMask } from './mask-cleanup'

export type WorkerRequest =
  | { id: number; type: 'load'; name: string; url: string }
  | { id: number; type: 'run'; name: string; bitmap: ImageBitmap; width: number; height: number }
export type WorkerReply = { id: number; error: string } | { id: number; data?: Uint8Array }

ort.env.wasm.numThreads = 1 // threads need cross-origin isolation, which the page does not have

const sessions = new Map<string, Promise<ort.InferenceSession>>()
const canvas = new OffscreenCanvas(1, 1)
const ctx = canvas.getContext('2d', { willReadFrequently: true })!

async function load(name: string, url: string) {
  let session = sessions.get(name)
  if (!session) {
    session = fetchModel(url).then((bytes) => ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }))
    sessions.set(name, session)
    session.catch(() => sessions.delete(name))
  }
  await session
}

async function run(name: string, bitmap: ImageBitmap, width: number, height: number): Promise<Uint8Array> {
  const session = await sessions.get(name)
  if (!session) throw new Error(`model ${name} is not loaded`)
  canvas.width = width
  canvas.height = height
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const rgba = ctx.getImageData(0, 0, width, height).data
  const plane = width * height
  const rgb = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i++) {
    rgb[i] = rgba[i * 4] / 255
    rgb[plane + i] = rgba[i * 4 + 1] / 255
    rgb[2 * plane + i] = rgba[i * 4 + 2] / 255
  }
  const out = await session.run({ rgb: new ort.Tensor('float32', rgb, [1, 3, height, width]) })
  const alpha = out.alpha.data as Float32Array
  const data = new Uint8Array(alpha.length)
  for (let i = 0; i < data.length; i++) data[i] = Math.min(255, Math.max(0, alpha[i] * 255 + 0.5))
  return cleanMask(data, width, height)
}

self.onmessage = async ({ data: message }: MessageEvent<WorkerRequest>) => {
  try {
    if (message.type === 'load') {
      await load(message.name, message.url)
      self.postMessage({ id: message.id } satisfies WorkerReply)
    } else {
      const data = await run(message.name, message.bitmap, message.width, message.height)
      self.postMessage({ id: message.id, data } satisfies WorkerReply, [data.buffer])
    }
  } catch (error) {
    self.postMessage({ id: message.id, error: error instanceof Error ? error.message : String(error) } satisfies WorkerReply)
  }
}
