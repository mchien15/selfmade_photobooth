import type { BrowserEnvironment, CameraErrorKind } from '../contracts'

export function toCameraErrorKind(error: unknown): CameraErrorKind {
  if (!navigator.mediaDevices?.getUserMedia) return 'no-api'
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'not-allowed'
  if (name === 'NotFoundError') return 'not-found'
  if (name === 'NotReadableError') return 'not-readable'
  if (name === 'OverconstrainedError') return 'overconstrained'
  return 'unknown'
}

const NOT_ALLOWED: Record<BrowserEnvironment['os'], string> = {
  ios: 'Camera đang bị chặn. Bấm "aA" ở thanh địa chỉ, chọn "Cài đặt trang web", rồi đặt Camera là "Cho phép".',
  android: 'Camera đang bị chặn. Bấm biểu tượng bên trái thanh địa chỉ, chọn "Quyền", rồi bật Camera.',
  macos:
    'Camera đang bị chặn. Chrome: System Settings → Privacy & Security → Camera → bật Google Chrome, tắt hẳn Chrome rồi mở lại. ' +
    'Safari: Safari → Settings → Websites → Camera → Allow.',
  windows: 'Camera đang bị chặn. Vào Settings → Privacy & security → Camera, bật quyền cho ứng dụng máy tính.',
  other: 'Camera đang bị chặn. Hãy cho phép camera cho trang này trong cài đặt trình duyệt.',
}

export function describeCameraError(
  kind: CameraErrorKind,
  env: BrowserEnvironment,
): { message: string; action: 'retry' | 'upload' | 'open-in-browser' | null } {
  const inApp = env.inAppName !== null
  const openInBrowser = {
    message: 'Ứng dụng này chặn camera. Hãy mở trang bằng Safari hoặc Chrome.',
    action: 'open-in-browser' as const,
  }
  switch (kind) {
    case 'no-api':
      return inApp
        ? openInBrowser
        : { message: 'Trình duyệt không cho dùng camera (cần HTTPS). Hãy mở bằng Safari hoặc Chrome, hoặc chọn ảnh từ máy.', action: 'upload' }
    case 'not-allowed':
      return inApp ? openInBrowser : { message: NOT_ALLOWED[env.os], action: 'upload' }
    case 'not-found':
      return { message: 'Không tìm thấy camera. Hãy chọn ảnh từ máy.', action: 'upload' }
    case 'not-readable':
      return { message: 'Hãy tắt app khác đang dùng camera (Zoom, cuộc gọi Messenger...) rồi thử lại.', action: 'retry' }
    default:
      return { message: 'Không bật được camera. Hãy thử lại.', action: 'retry' }
  }
}
