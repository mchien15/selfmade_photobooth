import { afterEach, expect, test, vi } from 'vitest'
import { createFailureMemory, fetchModel, maskMatchesFrame, pickModel, prefetchSegmentation, resetPrefetch } from './longpipe-models'

afterEach(() => vi.unstubAllGlobals())

test.each([
  [{ width: 1280, height: 720 }, false, 'small-landscape'],
  [{ width: 720, height: 1280 }, false, 'small-portrait'],
  [{ width: 640, height: 640 }, false, 'small-landscape'],
  [{ width: 1920, height: 1080 }, true, 'medium-landscape'],
  [{ width: 1080, height: 1920 }, true, 'medium-portrait'],
] as const)('picks model by orientation and use: %j still=%s', (size, still, name) => {
  expect(pickModel(size, { still }).name).toBe(name)
})

test('model shapes match the manifest', () => {
  expect(pickModel({ width: 2, height: 1 })).toMatchObject({ width: 384, height: 224 })
  expect(pickModel({ width: 1, height: 2 }, { still: true })).toMatchObject({ width: 320, height: 512 })
})

test('fetches the model once, then reads the cache', async () => {
  const store = new Map<string, Response>()
  const cache = {
    match: async (url: string) => store.get(url)?.clone(),
    put: async (url: string, res: Response) => void store.set(url, res),
  }
  vi.stubGlobal('caches', { open: async () => cache })
  const fetchMock = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])))
  vi.stubGlobal('fetch', fetchMock)
  const first = await fetchModel('/models/x.onnx')
  const second = await fetchModel('/models/x.onnx')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect([...new Uint8Array(first)]).toEqual([1, 2, 3])
  expect([...new Uint8Array(second)]).toEqual([1, 2, 3])
})

test('fetches without cache when Cache API is missing', async () => {
  vi.stubGlobal('caches', undefined)
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([9]))))
  expect([...new Uint8Array(await fetchModel('/m'))]).toEqual([9])
})

test.each([
  [false, 2],
  [true, 0],
])('prefetch at idle fires once, saveData=%s -> %s fetches', async (saveData, expected) => {
  resetPrefetch()
  vi.stubGlobal('navigator', { connection: { saveData }, maxTouchPoints: 0 })
  vi.stubGlobal('requestIdleCallback', (run: () => void) => run())
  vi.stubGlobal('caches', undefined)
  const fetchMock = vi.fn(async () => new Response(new Uint8Array([1])))
  vi.stubGlobal('fetch', fetchMock)
  await prefetchSegmentation()
  await prefetchSegmentation()
  expect(fetchMock).toHaveBeenCalledTimes(expected) // the wasm runtime and the small model
})

test('model fetch carries an abort signal so a stalled download ends', async () => {
  vi.stubGlobal('caches', undefined)
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(new Uint8Array([1])))
  vi.stubGlobal('fetch', fetchMock)
  await fetchModel('/m')
  expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal)
})

test('a failed model is remembered for 10 seconds', () => {
  let now = 1000
  const memory = createFailureMemory(() => now)
  expect(memory.recently('a')).toBe(false)
  memory.record('a')
  now += 9_000
  expect(memory.recently('a')).toBe(true)
  expect(memory.recently('b')).toBe(false)
  now += 1_500
  expect(memory.recently('a')).toBe(false)
})

test.each([
  [{ width: 384, height: 224 }, { width: 1280, height: 720 }, true],
  [{ width: 224, height: 384 }, { width: 1280, height: 720 }, false],
  [{ width: 224, height: 384 }, { width: 720, height: 1280 }, true],
  [{ width: 384, height: 224 }, { width: 720, height: 1280 }, false],
])('mask %j fits frame %j: %s', (mask, frame, fits) => {
  expect(maskMatchesFrame(mask, frame)).toBe(fits)
})
