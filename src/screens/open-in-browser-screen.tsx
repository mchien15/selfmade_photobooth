// Stub, owned by Phase 02.
import type { BrowserEnvironment } from '../contracts'

export function OpenInBrowserScreen({ environment }: { environment: BrowserEnvironment }) {
  return <p>Hãy mở trang này bằng Safari hoặc Chrome{environment.inAppName ? ` (đang trong ${environment.inAppName})` : ''}.</p>
}
