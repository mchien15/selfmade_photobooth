import { describe, expect, it, vi } from 'vitest'
import { buildEscapeUrl, detectBrowserEnvironment } from './browser-environment'

vi.stubGlobal('navigator', { maxTouchPoints: 0 })

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ANDROID = 'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36'
const URL_ = 'https://booth.example.com/?a=1'
const ESC = 'booth.example.com/?a=1&from=escape'

describe('detectBrowserEnvironment', () => {
  const cases: [string, string, string, string | null, string | null][] = [
    ['facebook ios', `${IOS} [FBAN/FBIOS;FBAV/430.0]`, URL_, 'Facebook', `x-safari-https://${ESC}`],
    ['messenger ios', `${IOS} [FBAN/MessengerForiOS;FBAV/430.0]`, URL_, 'Facebook Messenger', `x-safari-https://${ESC}`],
    ['threads ios', `${IOS} Barcelona 300.0.0`, URL_, 'Threads', `x-safari-https://${ESC}`],
    ['instagram ios', `${IOS} Instagram 300.0.0.0`, URL_, 'Instagram', `instagram://extbrowser/?url=${encodeURIComponent(`https://${ESC}`)}`],
    ['facebook android', `${ANDROID} [FB_IAB/FB4A;FBAV/430.0]`, URL_, 'Facebook', `intent://${ESC}#Intent;scheme=https;end`],
    ['instagram android', `${ANDROID} Instagram 300.0.0.0`, URL_, 'Instagram', `intent://${ESC}#Intent;scheme=https;end`],
    ['tiktok ios', `${IOS} musical_ly_30.0.0 BytedanceWebview`, URL_, 'TikTok', null],
    ['zalo ios', `${IOS} Zalo`, URL_, 'Zalo', null],
    ['safari ios', `${IOS} Version/17.0 Safari/604.1`, URL_, null, null],
    ['chrome macos', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36', URL_, null, null],
    ['edge windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36 Edg/120', URL_, null, null],
    ['from=escape hides in-app', `${IOS} Instagram 300.0.0.0`, 'https://booth.example.com/?from=escape', null, null],
  ]
  it.each(cases)('%s', (_n, ua, url, inAppName, escapeUrl) => {
    const env = detectBrowserEnvironment(ua, url)
    expect(env.inAppName).toBe(inAppName)
    expect(env.escapeUrl).toBe(escapeUrl)
  })

  it('detects os', () => {
    expect(detectBrowserEnvironment(IOS, URL_).os).toBe('ios')
    expect(detectBrowserEnvironment(ANDROID, URL_).os).toBe('android')
  })
})

describe('buildEscapeUrl', () => {
  it('null when not in-app', () => {
    expect(buildEscapeUrl({ os: 'ios', inAppName: null }, URL_)).toBeNull()
  })
})
