import { useState } from 'react'
import type { BrowserEnvironment } from '../contracts'
import { PhotoUpload } from '../camera/photo-upload'

export function OpenInBrowserScreen({
  environment,
  onPhotos,
}: {
  environment: BrowserEnvironment
  onPhotos?: (photos: ImageBitmap[]) => void
}) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  const app = environment.inAppName ? ` (đang trong ${environment.inAppName})` : ''
  return (
    <main className="mx-auto max-w-md p-4 text-center">
      <h1 className="mb-2 text-xl font-semibold">Mở bằng trình duyệt</h1>
      <p className="mb-4">Camera không chạy được trong ứng dụng này{app}. Hãy mở trang bằng Safari hoặc Chrome.</p>
      {environment.escapeUrl ? (
        <a
          href={environment.escapeUrl}
          onClick={(e) => {
            // Facebook and Threads on iOS only follow x-safari-https through window.open.
            if (environment.escapeUrl?.startsWith('x-safari-')) {
              e.preventDefault()
              window.open(environment.escapeUrl, '_blank')
            }
          }}
          className="mb-3 block rounded bg-accent px-4 py-2 text-accent-text">
          Mở bằng {environment.os === 'ios' ? 'Safari' : 'Chrome'}
        </a>
      ) : (
        <p className="mb-3">Bấm nút "•••" ở góc màn hình, chọn "Mở bằng trình duyệt", hoặc sao chép link rồi dán vào Safari hoặc Chrome.</p>
      )}
      <button onClick={() => void copy()} className="mb-4 rounded border px-4 py-2">
        {copied ? 'Đã sao chép link' : 'Sao chép link'}
      </button>
      {onPhotos && <PhotoUpload onPhotos={onPhotos} />}
    </main>
  )
}
