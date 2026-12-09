import { useMemo, useState } from 'react'
import type { BrowserEnvironment } from '../contracts'
import { exportFileName } from '../frames/export'
import { copyImage, downloadImage, getSaveCaps, saveActions, shareImage, type SaveAction } from './save-image'

const LABELS: Record<SaveAction, string> = {
  download: 'Tải ảnh',
  copy: 'Copy ảnh',
  'send-to-phone': 'Gửi sang điện thoại',
  share: 'Lưu ảnh',
}
const HOLD_HINT = 'Nhấn giữ ảnh để lưu'

/** `blob` is the JPEG exported before the tap (Safari needs it ready); `canvas` is only for the PNG copy. */
export function SaveButtons({ blob, canvas, env }: { blob: Blob; canvas: HTMLCanvasElement; env: BrowserEnvironment }) {
  const fileName = useMemo(() => exportFileName(new Date()), [])
  const caps = useMemo(() => getSaveCaps(blob, fileName), [blob, fileName])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const actions = saveActions(env, caps)

  function run(action: SaveAction) {
    setMessage('')
    if (action === 'download') return downloadImage(blob, fileName)
    setBusy(true) // blocks a second tap while the sheet is open
    const task =
      action === 'copy'
        ? copyImage(canvas).then(
            () => 'Đã copy. Dán vào Zalo hoặc Messenger bằng ⌘V / Ctrl+V',
            () => 'Không copy được, hãy dùng Tải ảnh',
          )
        : shareImage(blob, fileName).then((r) => (r === 'failed' ? `Không mở được bảng chia sẻ, ${HOLD_HINT.toLowerCase()}` : ''))
    void task.then((m) => {
      setMessage(m)
      setBusy(false)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2">
        {actions.map((a, i) => (
          <button key={a} type="button" disabled={busy} data-primary={i === 0}
            className={i === 0 ? 'min-h-12 rounded-full bg-accent px-5 py-2 font-semibold text-accent-text hover:brightness-110 disabled:opacity-50' : 'tag-button'}
            onClick={() => run(a)}>
            {LABELS[a]}
          </button>
        ))}
      </div>
      {(caps.coarsePointer || actions.length === 0) && <p className="text-sm text-muted">{HOLD_HINT}</p>}
      {!caps.coarsePointer && <p className="text-sm text-muted">Kéo ảnh thẳng vào khung chat cũng được</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  )
}
