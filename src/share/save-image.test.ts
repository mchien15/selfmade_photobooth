import { afterEach, expect, it, vi } from 'vitest'
import type { BrowserEnvironment } from '../contracts'
import { downloadAllAction, saveActions, shareFiles, shareImage, type SaveCaps } from './save-image'

const env = (os: BrowserEnvironment['os'], inAppName: string | null = null): BrowserEnvironment => ({ os, inAppName, isTouch: false, escapeUrl: null })
const caps = (c: Partial<SaveCaps>): SaveCaps => ({ coarsePointer: false, canShareFiles: false, canCopyImage: false, ...c })

it.each([
  ['desktop with everything', env('macos'), caps({ canShareFiles: true, canCopyImage: true }), ['download', 'copy', 'send-to-phone']],
  ['desktop without canShare', env('windows'), caps({ canCopyImage: true }), ['download', 'copy']],
  ['desktop without clipboard', env('windows'), caps({ canShareFiles: true }), ['download', 'send-to-phone']],
  ['ios safari', env('ios'), caps({ coarsePointer: true, canShareFiles: true }), ['share']],
  ['android chrome with canShare', env('android'), caps({ coarsePointer: true, canShareFiles: true }), ['share', 'download']],
  ['android chrome without canShare', env('android'), caps({ coarsePointer: true }), ['download']],
  ['zalo on ios', env('ios', 'Zalo'), caps({ coarsePointer: true, canShareFiles: true }), ['share']],
  ['messenger on android', env('android', 'Messenger'), caps({ coarsePointer: true }), []],
  ['instagram on ios without share', env('ios', 'Instagram'), caps({ coarsePointer: true }), []],
] as const)('chooses save actions by device and browser: %s', (_name, e, c, expected) => {
  expect(saveActions(e, c)).toEqual(expected)
})

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['cancelled', new DOMException('x', 'AbortError'), 'cancelled'],
  ['refused', new DOMException('x', 'NotAllowedError'), 'failed'],
] as const)('cancelled share shows no error: %s', async (_n, err, expected) => {
  vi.stubGlobal('navigator', { share: () => Promise.reject(err) })
  expect(await shareImage(new Blob(['x'], { type: 'image/jpeg' }), 'a.jpg')).toBe(expected)
})

it('calls navigator.share synchronously inside the tap', () => {
  const share = vi.fn(() => Promise.resolve())
  vi.stubGlobal('navigator', { share })
  void shareImage(new Blob(['x'], { type: 'image/jpeg' }), 'a.jpg')
  expect(share).toHaveBeenCalledTimes(1)
})

it.each([
  ['laptop, even with file share', env('macos'), caps({ canShareFiles: true }), 'zip'],
  ['phone with file share', env('ios'), caps({ coarsePointer: true, canShareFiles: true }), 'share'],
  ['phone without file share', env('android'), caps({ coarsePointer: true }), 'zip'],
  ['in-app browser without file share', env('ios', 'Zalo'), caps({ coarsePointer: true }), null],
] as const)('download-all button picks share or zip: %s', (_name, e, c, expected) => {
  expect(downloadAllAction(e, c, 5)).toBe(expected)
})

it.each([
  ['android with 11 files', env('android'), 11, 'zip'],
  ['android with 10 files', env('android'), 10, 'share'],
  ['ios with 20 files', env('ios'), 20, 'share'],
] as const)('share is capped at 10 files outside iOS: %s', (_name, e, count, expected) => {
  expect(downloadAllAction(e, caps({ coarsePointer: true, canShareFiles: true }), count)).toBe(expected)
})

it('shares every file in one call inside the tap', () => {
  const share = vi.fn(() => Promise.resolve())
  vi.stubGlobal('navigator', { share })
  const files = ['a', 'b', 'c'].map((n) => new File(['x'], `${n}.jpg`, { type: 'image/jpeg' }))
  void shareFiles(files)
  expect(share).toHaveBeenCalledTimes(1)
  expect(share).toHaveBeenCalledWith({ files })
})
