import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BrowserEnvironment, CameraErrorKind } from '../contracts'
import { describeCameraError, toCameraErrorKind } from './camera-errors'

const env = (over: Partial<BrowserEnvironment> = {}): BrowserEnvironment => ({
  os: 'other',
  inAppName: null,
  isTouch: false,
  escapeUrl: null,
  ...over,
})

afterEach(() => vi.unstubAllGlobals())

describe('toCameraErrorKind', () => {
  it.each([
    ['NotAllowedError', 'not-allowed'],
    ['SecurityError', 'not-allowed'],
    ['NotFoundError', 'not-found'],
    ['NotReadableError', 'not-readable'],
    ['OverconstrainedError', 'overconstrained'],
    ['AbortError', 'unknown'],
  ])('%s -> %s', (name, kind) => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => {} } })
    expect(toCameraErrorKind(new DOMException('x', name))).toBe(kind)
  })

  it('no mediaDevices -> no-api', () => {
    vi.stubGlobal('navigator', {})
    expect(toCameraErrorKind(new Error('x'))).toBe('no-api')
  })
})

describe('describeCameraError', () => {
  const cases: [string, CameraErrorKind, Partial<BrowserEnvironment>, RegExp, string | null][] = [
    ['no-api', 'no-api', {}, /HTTPS|trình duyệt/, 'upload'],
    ['no-api in-app', 'no-api', { os: 'ios', inAppName: 'Zalo' }, /Safari|Chrome/, 'open-in-browser'],
    ['denied iphone', 'not-allowed', { os: 'ios' }, /aA.*Cài đặt trang web.*Camera/, 'upload'],
    ['denied android', 'not-allowed', { os: 'android' }, /biểu tượng.*Quyền/, 'upload'],
    ['denied mac', 'not-allowed', { os: 'macos' }, /Privacy & Security.*Camera.*Google Chrome[\s\S]*Safari.*Websites.*Camera/, 'upload'],
    ['denied windows', 'not-allowed', { os: 'windows' }, /Privacy & security.*Camera/, 'upload'],
    ['denied in-app', 'not-allowed', { os: 'android', inAppName: 'Messenger' }, /Chrome|trình duyệt/, 'open-in-browser'],
    ['not-found', 'not-found', {}, /Không tìm thấy camera/, 'upload'],
    ['not-readable', 'not-readable', {}, /Zoom/, 'retry'],
    ['unknown', 'unknown', {}, /thử lại/i, 'retry'],
  ]
  it.each(cases)('%s', (_n, kind, e, message, action) => {
    const r = describeCameraError(kind, env(e))
    expect(r.message).toMatch(message)
    expect(r.action).toBe(action)
  })
})
