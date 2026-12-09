// Stub, owned by Phase 02.
import type { BrowserEnvironment } from '../contracts'

export function detectBrowserEnvironment(): BrowserEnvironment {
  return { os: 'other', inAppName: null, isTouch: 'ontouchstart' in window, escapeUrl: null }
}
