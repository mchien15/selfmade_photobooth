import InAppSpy from 'inapp-spy'
import type { BrowserEnvironment } from '../contracts'

type Os = BrowserEnvironment['os']

/** Link that opens `url` in the system browser, or null when no known link works. Always adds ?from=escape. */
export function buildEscapeUrl(env: Pick<BrowserEnvironment, 'os' | 'inAppName'>, url: string): string | null {
  const name = env.inAppName
  if (!name) return null
  const u = new URL(url)
  u.searchParams.set('from', 'escape')
  const bare = `${u.host}${u.pathname}${u.search}`
  if (/tiktok|zalo/i.test(name)) return null
  if (env.os === 'android') return `intent://${bare}#Intent;scheme=https;end`
  if (env.os !== 'ios') return null
  if (/instagram/i.test(name)) return `instagram://extbrowser/?url=${encodeURIComponent(u.href)}`
  if (/facebook|messenger|threads/i.test(name)) return `x-safari-https://${bare}`
  return null
}

/** The raw inapp-spy result plus our Zalo check (inapp-spy has no appKey for Zalo). */
export function spyInApp(userAgent: string): { isInApp: boolean; name: string | null } {
  const r = InAppSpy({ ua: userAgent })
  if (/Zalo/i.test(userAgent)) return { isInApp: true, name: 'Zalo' }
  // inapp-spy reports FBAN/FBIOS and FB_IAB/FB4A as Messenger; those are the Facebook app.
  if (/FBAN\/FBIOS|FB_IAB\/FB4A/.test(userAgent)) return { isInApp: true, name: 'Facebook' }
  return { isInApp: r.isInApp, name: r.isInApp ? (r.appName ?? 'Unknown') : null }
}

export function detectBrowserEnvironment(userAgent = navigator.userAgent, url = location.href): BrowserEnvironment {
  const os: Os = /iPhone|iPad|iPod/.test(userAgent)
    ? 'ios'
    : /Android/.test(userAgent)
      ? 'android'
      : /Macintosh/.test(userAgent)
        ? 'macos'
        : /Windows/.test(userAgent)
          ? 'windows'
          : 'other'
  const escaped = new URL(url).searchParams.get('from') === 'escape'
  const inAppName = escaped ? null : spyInApp(userAgent).name
  return { os, inAppName, isTouch: navigator.maxTouchPoints > 0, escapeUrl: buildEscapeUrl({ os, inAppName }, url) }
}
