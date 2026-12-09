// Stub, owned by Phase 02: OS only, no in-app detection yet.
import type { BrowserEnvironment } from '../contracts'

export function detectBrowserEnvironment(userAgent = navigator.userAgent, _url = location.href): BrowserEnvironment {
  const os = /iPhone|iPad|iPod/.test(userAgent)
    ? 'ios'
    : /Android/.test(userAgent)
      ? 'android'
      : /Macintosh/.test(userAgent)
        ? 'macos'
        : /Windows/.test(userAgent)
          ? 'windows'
          : 'other'
  return { os, inAppName: null, isTouch: navigator.maxTouchPoints > 0, escapeUrl: null }
}
