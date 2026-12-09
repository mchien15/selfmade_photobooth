import { useEffect, useMemo, useState } from 'react'
import type { BackdropDef, BrowserEnvironment, CapturedShot, FrameDef, SessionSettings } from '../contracts'
import { createPipeline } from '../pipeline/create-pipeline'
import type { DiscardedShot } from '../session/capture-session'
import { exportAllShots, zipFileName, zipShots } from './export-shots'
import { canShareFiles, downloadAllAction, downloadImage, shareFiles } from './save-image'

interface Props {
  kept: CapturedShot[]
  discarded: DiscardedShot[]
  frame: FrameDef
  settings: SessionSettings
  backdrop: BackdropDef | null
  env: BrowserEnvironment
}

/** Exports every photo ever taken when the screen opens (Safari rejects `share` after an await), then enables the button. The ZIP is built up front too: it is the fallback when sharing fails. */
export function DownloadAllButton({ kept, discarded, frame, settings, backdrop, env }: Props) {
  const [state, setState] = useState<{ files: File[]; zip: Blob } | 'error' | undefined>()
  const [attempt, setAttempt] = useState(0)
  const coarsePointer = useMemo(() => matchMedia('(pointer: coarse)').matches, [])
  const fileName = useMemo(() => zipFileName(new Date()), [])

  useEffect(() => {
    let cancelled = false
    setState(undefined)
    const pipeline = createPipeline()
    void (async () => {
      const list = await exportAllShots(kept, discarded, { frame, settings, backdrop, pipeline }, () => cancelled)
      if (cancelled) return
      const zip = await zipShots(list)
      if (!cancelled) setState({ files: list.map((f) => new File([f.blob], f.name, { type: 'image/jpeg' })), zip })
    })()
      .catch((e) => {
        console.error('export all photos failed', e)
        if (!cancelled) setState('error')
      })
      .finally(() => pipeline.dispose())
    return () => {
      cancelled = true
    }
  }, [kept, discarded, frame, settings, backdrop, attempt])

  const ready = typeof state === 'object' ? state : null
  const count = kept.length + discarded.length
  const action = downloadAllAction(env, { coarsePointer, canShareFiles: !!ready && canShareFiles(ready.files) }, count)
  const className = 'min-h-11 rounded-full border border-line bg-surface px-5 py-2 disabled:opacity-50'
  if (state === 'error') return <button type="button" onClick={() => setAttempt((n) => n + 1)} className={className}>Thử lại</button>
  if (!action) return null
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={() =>
        action === 'share'
          ? void shareFiles(ready!.files).then((r) => r === 'failed' && downloadImage(ready!.zip, fileName))
          : downloadImage(ready!.zip, fileName)
      }
      className={className}
    >
      Tải {count} ảnh đã chụp
    </button>
  )
}
